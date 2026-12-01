# TrollsTravel — modular rewrite

Модульная переработка rampo3/trolls-travel.

## Что изменилось

| Было | Стало |
|------|--------|
| Один back.js ~3100 строк | Модули по зонам ответственности |
| Константы размазаны | src/config/constants.js |
| Ключ Supabase в репо | online-config.example.js |
| Валидация только на клиенте | validateCapture() + SQL notes |
| Манифест без theme/background | Дополнен |

## Структура

```
src/
  config/constants.js
  config/online.js
  state/store.js
  geometry/territory.js
  auth/supabaseClient.js
  map/map.js
  character/troll.js
  shop/catalog.js
  ui/screens.js
  utils/helpers.js
  main.js
supabase/validation-notes.sql
public/
  manifest.webmanifest
  online-config.example.js
  css.css, ivanovo-urban-okrug.js
  back.original.js, index.original.html  (справка)
```

## Подключение

В index.html замени скрипт back.js на:

```html
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="ivanovo-urban-okrug.js"></script>
<script src="online-config.js"></script>
<script type="module" src="./src/main.js"></script>
```

3D-тролль: перенеси buildTroll и helpers из back.original.js в src/character/troll.js.

Примени supabase/validation-notes.sql в SQL Editor.

## Статус

- [x] Разбиение монолита
- [x] Константы, state, geometry, auth, map, shop, ui
- [x] Улучшенный manifest
- [x] Заметки серверной валидации
- [ ] Полный порт 3D mesh (~700 строк из back.js)
- [ ] Service Worker
- [ ] Edge Function с проверкой границы Иваново
