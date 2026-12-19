# Conversa Denji e Reze

Páginas para celular e PC com Flask + SQLite.

## Rodar no seu computador
    pip install -r requirements.txt
    python app.py
Abra http://localhost:5000

## Falas iniciais do Denji
Edite `static/falas.json` (uma fala por linha, entre aspas).

## Como funciona
- Cada pessoa escreve um grupo de balões (até 12) e envia o grupo inteiro. As mensagens ficam em `chat.db` (criado sozinho): grupo, ordem do balão, autor, texto e horário.
- O botão "Próximo" mostra os balões um a um, grupo por grupo, na ordem em que os grupos foram enviados.
- O ponto onde cada pessoa parou fica salvo no banco.
- Limite de 160 caracteres por balão.

## Colocar no ar (grátis): PythonAnywhere
1. Crie conta em pythonanywhere.com, aba Files, e envie o zip. Abra um Bash console e rode `unzip denji-chat.zip`.
2. Aba Web, "Add a new web app", Flask, Python 3.10 ou mais novo.
3. Em "Code", coloque o caminho da pasta (ex.: /home/SEUUSUARIO/denji-chat).
4. Edite o arquivo WSGI e deixe só isto:

       import sys
       sys.path.insert(0, "/home/SEUUSUARIO/denji-chat")
       from app import app as application

5. Clique em Reload. O endereço fica SEUUSUARIO.pythonanywhere.com
