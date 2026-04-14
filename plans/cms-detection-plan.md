# План реализации панели детекта CMS (расширенный)

## 0. Вводные и подтвержденные решения

- Стек: NodeJS API + воркер на Express, доступ к БД через Knex.
- Прокси обязательны: ротация, до 3 повторов на домен.
- Авторизации нет.
- CSV экспорт: UTF-8, разделитель запятая, поля domain,http_status,lang,cms,is_forum,checked_at.
- Источники доменов: каталог [`domains`](domains) (пример [`domains/quarterlyupdate.txt`](domains/quarterlyupdate.txt)).
- Инфраструктура и доступ к БД: [`docker-compose.yml`](docker-compose.yml) + [`.env`](.env).
- Прокси: [`proxy.txt`](proxy.txt).

## 1. Инвентаризация и финальная фиксация требований

1. Подтвердить формат доменов: строка = домен, без схемы, только domain.tld или sub.domain.tld.
2. Уточнить стратегию повторного импорта: тот же файл может быть загружен повторно, дубликаты исключаются уникальным индексом.
3. Зафиксировать требования по скорости чтения/записи для 25–50 млн строк и роста.
4. Подтвердить, что индексация выполняется в фоне и переживает закрытие панели.

## 2. Схема БД и индексы (масштабирование на десятки миллионов)

### 2.1 Таблица доменов

- Таблица domains: ключевые поля domain, http_status, lang, cms, is_forum, checked_at, created_at, updated_at.
- Уникальный индекс по domain для устранения дублей при повторных импортировании.
- Отдельный индекс для фильтров по cms, is_forum, http_status, lang.
- Композитные индексы для ускорения фильтров и статистики: cms + is_forum, http_status + is_forum, lang + cms.
- Индекс по checked_at для фильтрации и сортировки по времени.

### 2.2 Таблица задач

- Таблица tasks: status, total, processed, errors, started_at, paused_at, stopped_at, resumed_at.
- Поля для checkpoint: current_file, current_offset, last_domain, resume_token.
- Индексы: status, started_at.

### 2.3 Таблица логов

- Таблица task_logs: task_id, level, message, created_at.
- Индекс: task_id + created_at для серверной пагинации.

### 2.4 Миграции

- Миграции в [`backend/src/db/migrations`](backend/src/db/migrations).
- Использовать подход миграций с отдельными файлами: одна миграция на таблицу/индекс.

## 3. Архитектура фонового процесса

### 3.1 Общий контур

- Воркеры запускаются отдельно от UI и API.
- Воркер читает каталог [`domains`](domains) и формирует очередь доменов.
- Чтение файлов потоково и по чанкам, без загрузки в память.

### 3.2 Импорт доменов

- Чтение строк с нормализацией (trim, lower-case при необходимости).
- Пакетная вставка в БД через COPY или батч INSERT ... ON CONFLICT DO NOTHING.
- Обновление tasks.processed после каждого батча.

### 3.3 Детект и обработка

- Для каждого домена: HTTP запрос, анализ статуса, при 2xx — парсинг lang.
- Извлечение lang из атрибутов html lang, meta http-equiv Content-Language, заголовка Content-Language.
- Детект CMS и форумных движков по сигнатурам (см. раздел 4).
- Запись результата в domains и лог строки в task_logs.

### 3.4 Pause/Resume/Stop

- Воркер регулярно проверяет tasks.status.
- При pause: сохраняются current_file и current_offset.
- При resume: продолжение с сохраненного места.
- При stop: корректное завершение обработки батча и обновление статуса.

## 4. Детектор CMS и форумных движков

### 4.1 Подход

- Использовать многоуровневые сигнатуры:
  - HTML следы (meta generator, специфичные скрипты и пути).
  - URL паттерны (wp-content, administrator, user/login).
  - HTTP заголовки (X-Generator, X-Powered-By).
  - Известные пути статических ресурсов.
- Ранжирование сигнатур: строгие сигнатуры дают сразу 100% матч.
- Хранить сигнатуры в конфиге (json или ts файл), что упрощает расширение.

### 4.2 CMS список

- Поддержка: WordPress, Joomla, Drupal, TYPO3, Magento, PrestaShop, OpenCart, Shopify, Wix, Squarespace, Webflow, Ghost, Strapi, Contentful, Sanity, Umbraco, OctoberCMS, MODX, ExpressionEngine, Craft CMS, DLE.

### 4.3 Форумные движки

- Поддержка: phpBB, vBulletin, XenForo, Invision Community, Discourse, MyBB, SMF, Vanilla Forums, Flarum, NodeBB, PunBB, FluxBB, bbPress, WoltLab Suite Forum, YaBB, miniBB, Phorum, Simple Forum, Ikonboard, UseBB.
- Отмечать is_forum = true для этих CMS.

### 4.4 Сеть и прокси

- Пул прокси из [`proxy.txt`](proxy.txt).
- Ротация прокси на домен.
- До 3 попыток на домен с разными прокси.
- Ограничение таймаутов и ограничение максимальной загрузки HTML.

## 5. API (Express)

### 5.1 Управление задачами

- Запуск индексации, пауза, продолжение, остановка.
- Эндпоинт статуса: total, processed, errors, status, current_file.

### 5.2 Статистика

- Всего доменов в БД.
- Количество проиндексированных и процент успешного детекта.
- Распределение по cms и по lang.
- Статистика по is_forum и http_status.

### 5.3 Список доменов

- Серверная пагинация с фильтрами по cms, http_status, is_forum.
- Сортировка по checked_at или domain.
- Возврат выбранных полей для таблицы.

### 5.4 Экспорт CSV

- Принимает текущие фильтры и возвращает полный результат.
- Реализация через потоковую генерацию CSV.

### 5.5 Логи

- Пагинация по task_logs.
- Поддержка polling на клиенте.

## 6. UI на Vuetify

### 6.1 Dashboard

- Кнопки индексировать, пауза, продолжить, стоп.
- Карточки с метриками и прогрессом задачи.
- Графики/списки по cms и lang.

### 6.2 Таблица доменов

- v-data-table с серверной пагинацией.
- Фильтры по cms, http_status, is_forum.
- Экспорт CSV с примененными фильтрами.

### 6.3 Экран логов

- Таблица или лента логов с серверной пагинацией.
- Периодический опрос API.

## 7. Runtime и деплой

- В [`docker-compose.yml`](docker-compose.yml) добавить сервисы API и воркера, соединенные с PostgreSQL и сетью.
- Воркер запускается отдельно и продолжает работу независимо от UI.
- Логи пишутся в БД и stdout.

## 8. Детализация шагов реализации

1. Добавить миграции для таблиц domains, tasks, task_logs и индексов.
2. Реализовать слой БД на Knex (инициализация, пул соединений).
3. Реализовать воркер индексации с чтением файлов по чанкам.
4. Реализовать модуль прокси-ротации и HTTP клиента.
5. Реализовать детектор CMS и форумов на сигнатурах.
6. Реализовать управление задачами и checkpoint state.
7. Реализовать API для управления задачами, статистики, списка доменов, экспорта, логов.

8. Реализовать UI: Dashboard, Таблица доменов, Экран логов.
9. Провести тесты на небольшом файле из [`domains`](domains).
10. Документировать запуск через [`docker-compose.yml`](docker-compose.yml).

## 9. Диаграмма потоков

```mermaid
flowchart LR
  Domains[domains files] --> Parser[streaming parser]
  Parser --> Batch[batch insert]
  Batch --> Queue[detect queue]
  Queue --> Detector[cms detector]
  Detector --> DB[(postgres)]
  Detector --> Logs[(task logs)]
  UI[vuetify ui] --> API[express api]
  API --> DB
  API --> Logs
  UI --> API
```

## 10. Следующие шаги

- Согласовать план и перейти к реализации в режиме Code.
