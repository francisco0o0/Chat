import os
import sqlite3
from datetime import datetime, timezone

from flask import Flask, g, jsonify, request, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("CHAT_DB", os.path.join(BASE_DIR, "chat.db"))
PESSOAS = ("zy", "lyni")
MAX_CHARS = 160      # por balao
MAX_BALOES = 12      # por grupo

app = Flask(__name__, static_folder="static", static_url_path="/static")


# ---------- banco de dados ----------

def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    db = sqlite3.connect(DB_PATH)
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS messages (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            group_id   INTEGER NOT NULL DEFAULT 0,  -- todos os baloes enviados juntos
            position   INTEGER NOT NULL DEFAULT 0,  -- ordem do balao dentro do grupo
            author     TEXT NOT NULL CHECK (author IN ('zy', 'lyni')),
            text       TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        -- ate qual mensagem (id) cada pessoa ja leu
        CREATE TABLE IF NOT EXISTS progress (
            who     TEXT PRIMARY KEY CHECK (who IN ('zy', 'lyni')),
            last_id INTEGER NOT NULL DEFAULT 0
        );
        INSERT OR IGNORE INTO progress (who, last_id) VALUES ('zy', 0), ('lyni', 0);
        """
    )
    # bancos criados antes dos grupos: acrescenta as colunas novas
    cols = [r[1] for r in db.execute("PRAGMA table_info(messages)")]
    if "group_id" not in cols:
        db.execute("ALTER TABLE messages ADD COLUMN group_id INTEGER NOT NULL DEFAULT 0")
        db.execute("UPDATE messages SET group_id = id")
    if "position" not in cols:
        db.execute("ALTER TABLE messages ADD COLUMN position INTEGER NOT NULL DEFAULT 0")
    db.commit()
    db.close()


init_db()


# ---------- funcoes auxiliares ----------

def msg_to_dict(row):
    return {
        "id": row["id"],
        "group_id": row["group_id"],
        "position": row["position"],
        "author": row["author"],
        "text": row["text"],
        "created_at": row["created_at"],
    }


def get_cursor(db, who):
    return db.execute("SELECT last_id FROM progress WHERE who = ?", (who,)).fetchone()["last_id"]


def count_pending(db, cursor):
    return db.execute("SELECT COUNT(*) AS n FROM messages WHERE id > ?", (cursor,)).fetchone()["n"]


def valid_who(value):
    value = (value or "").strip().lower()
    return value if value in PESSOAS else None


# ---------- paginas ----------

@app.get("/")
def pagina_inicial():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/chat")
def pagina_chat():
    return send_from_directory(app.static_folder, "chat.html")


# ---------- API ----------

@app.get("/api/state")
def api_state():
    """Estado atual de quem esta lendo: o que cada balao mostra e quantas falas faltam."""
    who = valid_who(request.args.get("who"))
    if not who:
        return jsonify(error="pessoa invalida"), 400
    db = get_db()
    cursor = get_cursor(db, who)
    bubbles = {}
    for pessoa in PESSOAS:
        row = db.execute(
            "SELECT * FROM messages WHERE author = ? AND id <= ? ORDER BY id DESC LIMIT 1",
            (pessoa, cursor),
        ).fetchone()
        bubbles[pessoa] = msg_to_dict(row) if row else None
    return jsonify(cursor=cursor, bubbles=bubbles, pending=count_pending(db, cursor))


@app.post("/api/next")
def api_next():
    """Avanca para a proxima mensagem (em ordem de envio, de qualquer uma das duas pessoas)."""
    data = request.get_json(silent=True) or {}
    who = valid_who(data.get("who"))
    if not who:
        return jsonify(error="pessoa invalida"), 400
    db = get_db()
    cursor = get_cursor(db, who)
    row = db.execute(
        "SELECT * FROM messages WHERE id > ? ORDER BY id ASC LIMIT 1", (cursor,)
    ).fetchone()
    if not row:
        return jsonify(message=None, pending=0)
    db.execute("UPDATE progress SET last_id = ? WHERE who = ?", (row["id"], who))
    db.commit()
    return jsonify(message=msg_to_dict(row), pending=count_pending(db, row["id"]))


@app.post("/api/messages")
def api_send():
    """Recebe um GRUPO de baloes (lista `texts`) e grava tudo de uma vez, em ordem."""
    data = request.get_json(silent=True) or {}
    who = valid_who(data.get("who"))
    if not who:
        return jsonify(error="pessoa invalida"), 400

    brutos = data.get("texts")
    if brutos is None and "text" in data:      # compatibilidade: mensagem unica
        brutos = [data.get("text")]
    if not isinstance(brutos, list):
        return jsonify(error="envie uma lista de baloes"), 400

    # tira quebras/espacos repetidos e ignora baloes vazios (mantendo a ordem)
    textos = [" ".join(str(t).split()) for t in brutos]
    textos = [t for t in textos if t]
    if not textos:
        return jsonify(error="mensagem vazia"), 400
    if len(textos) > MAX_BALOES:
        return jsonify(error=f"maximo de {MAX_BALOES} baloes por grupo"), 400
    if any(len(t) > MAX_CHARS for t in textos):
        return jsonify(error=f"maximo de {MAX_CHARS} caracteres por balao"), 400

    db = get_db()
    agora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    # uma unica transacao: o grupo entra inteiro e seguido, sem misturar com o da outra pessoa
    db.execute("BEGIN IMMEDIATE")
    try:
        grupo = db.execute("SELECT COALESCE(MAX(group_id), 0) + 1 AS g FROM messages").fetchone()["g"]
        for pos, texto in enumerate(textos, start=1):
            db.execute(
                "INSERT INTO messages (group_id, position, author, text, created_at) VALUES (?, ?, ?, ?, ?)",
                (grupo, pos, who, texto, agora),
            )
        db.commit()
    except Exception:
        db.rollback()
        raise
    return jsonify(ok=True, group_id=grupo, baloes=len(textos)), 201


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
