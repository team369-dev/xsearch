# XrumerSearch

Базовый запуск через Docker Compose.

## Запуск

```bash
docker compose up -d --build
```

После старта:

- UI: http://<SERVER_IP>:5173
- API: http://<SERVER_IP>:3000

## Domains

Файл со списком доменов лежит в `./domains/`. Путь внутри контейнера: `/domains`.
Формат — один домен в строке, без протокола и путей:

```
example.com
foo.bar
```

## proxy.txt

Файл прокси: `./proxy.txt` (монтируется в контейнер как `/proxy.txt`).
Формат — один прокси в строке, можно с логином/паролем:

```
http://user:pass@1.2.3.4:8080
```

## Остановка

```bash
docker compose down
```
