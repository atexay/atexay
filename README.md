# WeightStock

**WeightStock** - локальное веб-приложение для весового и количественного учета продуктов на небольшом складе кафе, столовой или другой точки общественного питания. Система помогает быстро оформлять приемку, списание и инвентаризацию, видеть текущие остатки, контролировать минимальные запасы и экспортировать журнал операций в CSV.

Проект выполнила **Шлычкина Екатерина Андреевна**, студентка группы **8.209-1**.

## Назначение

WeightStock ориентирован на локальное использование внутри доверенной сети предприятия. Приложение не требует облачной инфраструктуры: интерфейс, API и SQLite-база запускаются как единый сервис, а данные хранятся локально.

Основной сценарий работы:

1. Выбрать товар на плиточной панели.
2. Выбрать источник показаний: Bluetooth-весы, ручной ввод или эмулятор.
3. Указать тип операции: приемка, списание или инвентаризация.
4. Заполнить партию, поставщика, срок годности, тару и примечание.
5. Сохранить операцию и сразу увидеть обновленный остаток.

## Возможности

- плиточный каталог товаров с поиском и фильтрацией по категориям;
- учет весовых товаров в граммах и штучных товаров в единицах;
- операции приемки, списания и инвентаризации;
- автоматический пересчет нетто-веса с учетом тары;
- партии, поставщики и сроки годности;
- журнал операций;
- сводка остатков и предупреждения о низком запасе;
- CSV-экспорт журнала;
- локальные настройки с PIN-доступом администратора;
- диагностический раздел для обслуживания;
- Docker Compose для установки на локальный компьютер или мини-сервер;
- PWA-манифест и интерфейс, рассчитанный на планшетный экран.

## Интерфейс

Главный экран построен по tablet-first схеме:

- слева - плитки товаров;
- справа - панель текущей операции;
- ниже - последняя операция и краткая сводка по остаткам;
- подробные таблицы вынесены во вкладки "Журнал" и "Остатки";
- техническая диагностика вынесена во вкладку "Настройки".

Контрольные скриншоты находятся в каталоге `artifacts/`:

- `artifacts/weightstock-desktop.png`;
- `artifacts/weightstock-mobile.png`.

## Архитектура

Проект состоит из двух частей, которые в production запускаются одним Node.js-сервисом:

- **Frontend:** React + Vite.
- **Backend:** Node.js + Express.
- **Хранилище:** SQLite через `node:sqlite`.
- **Валидация:** Zod на write-endpoints.
- **Доставка:** Docker Compose.

Основные каталоги:

```text
WeightStock/
├── server/                 # Express API, SQLite, бизнес-правила учета
├── src/                    # React-интерфейс и адаптеры весов
├── src/scales/             # профили Bluetooth-весов и парсеры показаний
├── public/                 # PWA-манифест и иконка приложения
├── dist/                   # production-сборка фронтенда
├── artifacts/              # проверочные скриншоты
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

## Модель данных

SQLite-схема включает:

- `products` - товары, тип учета, остатки, минимальный запас, место хранения;
- `suppliers` - поставщики;
- `batches` - партии товаров и сроки годности;
- `users` - локальные пользователи;
- `scale_readings` - нормализованные показания весов;
- `operations` - журнал учетных операций;
- `settings` - локальные настройки приложения;
- `audit_events` - события аудита.

Для весовых товаров количество хранится в целых граммах. Для штучных товаров количество хранится в целых единицах.

## Правила учета

- **Приемка** увеличивает остаток.
- **Списание** уменьшает остаток.
- **Инвентаризация** устанавливает фактический остаток и сохраняет дельту.
- Вес нетто рассчитывается как `quantityGrams - tareGrams`.
- Списание ниже нуля запрещено, если в настройках не включено `allowNegativeStock`.
- Backend повторно валидирует все значения, включая источник показаний, количество, даты и идентификаторы товаров.

## Поддержка весов

Bluetooth в WeightStock реализован как адаптерная архитектура, а не как жесткая привязка к одной модели. Ручной ввод и эмулятор остаются полноценными рабочими режимами.

В проект включен публичный пакет профилей:

- Bluetooth SIG Weight Scale Service;
- Nordic UART ASCII scales;
- A&D AD-8541-SCALE HID text mode;
- METTLER TOLEDO MT-SICS over BLE bridge;
- OHAUS command protocol over BLE bridge;
- Xiaomi Mi Scale v1;
- Xiaomi Mi Scale v2 / Body Composition;
- Yunmai Mini / Premium / SE;
- Beurer BF family;
- Sanitas SBF family;
- Medisana BS440 / BS444;
- SilverCrest SBF75 / SBF77;
- Runtastic Libra;
- iHealth HS3;
- RENPHO / QN family;
- Easy Home 64050;
- Vigorun scale family;
- Digoo DG-S038H;
- Excelvan CF369BLE;
- Soehnle scale family.

Профили основаны на публичных спецификациях и списках совместимости. Это best-effort поддержка: фактическая работа конкретной модели зависит от прошивки, режима сопряжения и доступности GATT-сервисов в браузере.

## API

Основные endpoints:

| Метод | Путь | Назначение |
| --- | --- | --- |
| `GET` | `/api/health` | статус сервера, SQLite и версии приложения |
| `GET` | `/api/products` | список товаров с остатками |
| `POST` | `/api/products` | создание товара, требуется PIN администратора |
| `PATCH` | `/api/products/:id` | изменение товара, требуется PIN администратора |
| `GET` | `/api/operations` | журнал операций |
| `POST` | `/api/operations` | сохранение учетной операции |
| `GET` | `/api/stocks` | сводка остатков |
| `GET` | `/api/export/operations.csv` | экспорт журнала в CSV |
| `GET` | `/api/settings` | чтение настроек |
| `PATCH` | `/api/settings` | изменение настроек, требуется PIN администратора |

Пример операции:

```json
{
  "type": "Приемка",
  "productId": 1,
  "batchCode": "П-2026-05-16-01",
  "supplierId": 1,
  "expiresAt": "2026-06-05",
  "quantityGrams": 850,
  "quantityUnits": null,
  "tareGrams": 0,
  "source": "Bluetooth",
  "stable": true,
  "deviceName": "BLE-весы",
  "scaleProfileId": "bluetooth-sig-wss",
  "note": ""
}
```

## Требования

Для локального запуска без Docker:

- Node.js 25 или новее;
- npm.

Версия Node.js 25 нужна из-за использования встроенного модуля `node:sqlite`.

Для Docker-запуска:

- Docker;
- Docker Compose.

## Быстрый запуск для разработки

```bash
npm install
npm run dev
```

После запуска:

- frontend: `http://localhost:5173`;
- backend API: `http://localhost:8080/api`.

## Production-запуск без Docker

```bash
npm install
npm run build
npm start
```

По умолчанию приложение доступно по адресу:

```text
http://localhost:8080
```

## Запуск через Docker Compose

```bash
docker compose up --build
```

После запуска:

```text
http://localhost:8080
```

SQLite-данные хранятся в Docker volume `weightstock-data`.

## Настройки окружения

Пример находится в `.env.example`:

```env
PORT=8080
HOST=0.0.0.0
DATABASE_PATH=/app/data/weightstock.sqlite
ADMIN_PIN=1234
ALLOW_NEGATIVE_STOCK=false
```

Для локального запуска можно переопределить переменные окружения:

```bash
PORT=8080 HOST=127.0.0.1 DATABASE_PATH=./data/weightstock.sqlite npm start
```

## Тестирование

Запуск unit/API/parser тестов:

```bash
npm test
```

Проверка production-сборки:

```bash
npm run build
```

Покрываемые сценарии:

- приемка, списание и инвентаризация;
- вычитание тары;
- запрет отрицательных остатков;
- валидация источников показаний;
- CSV-экспорт;
- API health/products/operations/stocks/settings;
- парсинг Bluetooth WSS и текстовых кадров весов;
- реестр профилей весов.

## Безопасность и ограничения

WeightStock рассчитан на доверенную локальную сеть, а не на открытый интернет.

В проекте предусмотрены:

- PIN для административных настроек и изменения товаров;
- валидация всех write-запросов на backend;
- rate limiting для write-endpoints;
- структурированные ошибки API;
- запрет небезопасных значений количества, дат, источников и идентификаторов;
- отказ от доверия к Bluetooth/browser-данным без серверной проверки.

Для публичного размещения потребуются дополнительные меры: полноценная авторизация, HTTPS, управление ролями, аудит доступа и резервное копирование по регламенту.

## Источники и внешние материалы

- Web Bluetooth API: <https://developer.mozilla.org/en-US/docs/Web/API/Bluetooth/requestDevice>
- Bluetooth SIG Weight Scale Service: <https://www.bluetooth.com/specifications/specs/weight-scale-service-1-0-1/>
- Nordic UART Service: <https://developer.nordicsemi.com/>
- A&D AD-8541-SCALE: <https://www.aandd.jp/products/manual/balances/ad8541-scale.pdf>
- openScale supported scales: <https://github.com/oliexdev/openscale/wiki/supported-scales-in-openscale>
- BLE Scale Sync supported scales: <https://blescalesync.dev/guide/supported-scales>
- METTLER TOLEDO MT-SICS: <https://www.mt.com/>
- OHAUS interface commands: <https://www.scalesplus.com/>
- Иконки интерфейса: <https://thesvg.org/categories>

