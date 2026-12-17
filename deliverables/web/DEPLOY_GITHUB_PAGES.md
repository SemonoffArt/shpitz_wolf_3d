# Публикация «Лесной поляны» на GitHub Pages

**Короткий ответ: да, страница полностью подходит для GitHub Pages без каких-либо переделок.** Это статический сайт: HTML + CSS + ES-модули + локальный `three.js` r160 + девять `.glb` в `assets/models/` (заводской белый + 8 раскрасок). Серверный код (`serve.py`, `start_web.bat`) нужен только для локального запуска и на Pages не используется. Все пути в `index.html`, `app.js`, `styles.css` относительные (`./vendor/…`, `./assets/…`), поэтому сайт работает и в корне домена (`https://user.github.io/repo/`), и в подпапке (`https://user.github.io/repo/deliverables/web/`). Это проверено локальным запуском из подпапки `/web/`: загрузка и переключение раскрасок работают.

**Статус:** проект добавлен в репозиторий [`SemonoffArt/shpitz_wolf_3d`](https://github.com/SemonoffArt/shpitz_wolf_3d), ветка `main`, а сайт опубликован через GitHub Actions: **<https://semonoffart.github.io/shpitz_wolf_3d/>**. Рабочий workflow лежит в [`.github/workflows/pages.yml`](../../.github/workflows/pages.yml), а в настройках Pages выбран источник **GitHub Actions**. Ниже — как это устроено и как повторить настройку для копии или отдельного репозитория.

---

## Вариант 1 — GitHub Actions из существующего репозитория (рекомендуется)

Ничего не переносим: сайт остаётся в `deliverables/web`, а в репозиторий добавляется один workflow.

1. Создайте репозиторий на GitHub и отправьте туда проект (или только нужные папки):
   ```powershell
   git init
   git add deliverables/web .github/workflows/pages.yml
   git commit -m "Shpitz WOLF forest viewer"
   git branch -M main
   git remote add origin https://github.com/<USER>/<REPO>.git
   git push -u origin main
   ```
2. Скопируйте готовый файл [`deploy-github-pages.yml`](deploy-github-pages.yml) в репозиторий как `.github/workflows/pages.yml`.
   Он уже настроен на путь `deliverables/web`; если папку перенесёте — поправьте строки `cp … deliverables/web/…`.
3. В репозитории: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Сделайте push (или запустите workflow вручную: **Actions → Deploy forest viewer to GitHub Pages → Run workflow**).
5. Через ~30–60 секунд сайт будет по адресу:
   `https://<USER>.github.io/<REPO>/`
   (точный URL покажет шаг `Deploy to GitHub Pages` и блок Environments → github-pages).

Что делает workflow:
- забирает `deliverables/web/index.html`, `styles.css`, `app.js`, `fauna.js`, `vendor/`, `assets/`;
- **не** кладёт на сайт `preview*.png`, `README.md`, `serve.py`, `start_web.bat`, `deploy-github-pages.yml` — они не нужны посетителям;
- добавляет `.nojekyll`, загружает артефакт и деплоит его через `actions/deploy-pages`. Jekyll на сайте не используется.

Права: `contents: read`, `pages: write`, `id-token: write` уже прописаны в файле. Если в репозитории есть защита окружения `github-pages`, разрешите деплой с `main` (или нужной ветки).

---

## Вариант 2 — без Actions, «Deploy from a branch»

Подходит, если не хочется разбираться с workflow. GitHub Pages умеет публиковать только корень выбранной ветки (`/`) или папку **`/docs`** — произвольную `deliverables/web` выбрать нельзя.

### 2А. Папка `/docs` в текущем репозитории
1. Скопируйте содержимое `deliverables/web` в `docs/` в корне репозитория:
   ```powershell
   New-Item -ItemType Directory -Force docs | Out-Null
   Copy-Item deliverables\web\index.html,deliverables\web\styles.css,deliverables\web\app.js,deliverables\web\fauna.js,docs\ -Force
   Copy-Item deliverables\web\vendor,docs\vendor -Recurse -Force
   Copy-Item deliverables\web\assets,docs\assets -Recurse -Force
   New-Item -ItemType File -Force docs\.nojekyll | Out-Null
   ```
   (файлы `preview*`, `serve.py`, `start_web.bat`, `README.md` можно не копировать).
2. Commit + push в `main`.
3. **Settings → Pages → Source: Deploy from a branch → Branch: `main`, folder: `/docs` → Save**.
4. Через 1–2 минуты: `https://<USER>.github.io/<REPO>/`.
   Внутри `docs/.nojekyll` уже лежит (пустой файл) — он отключает обработку Jekyll и гарантирует, что все файлы, включая `.glb`, попадут на сайт как есть.

### 2Б. Отдельный репозиторий только под сайт (самый простой для «просто показать»)
1. Создайте репозиторий, например `shpitz-wolf-forest`.
2. Положите в его **корень** содержимое `deliverables/web`: `index.html`, `styles.css`, `app.js`, `fauna.js`, `vendor/`, `assets/`, а также пустой `.nojekyll`.
3. **Settings → Pages → Deploy from a branch → `main` / `/ (root)` → Save**.
4. Сайт: `https://<USER>.github.io/shpitz-wolf-forest/`.
   `start_web.bat`, `serve.py`, `README.md`, `preview*.png` можно не переносить (или перенести — на работу не влияют).

---

## Почему это работает и что учесть

| Вопрос | Ответ для этой страницы |
|---|---|
| Нужен ли Python/Node/бэкенд на хостинге? | Нет. `serve.py` и `start_web.bat` — только локальный запуск. На Pages всё статическое. |
| Абсолютные пути / `localhost`? | Нет. Все импорты и модели относительные, `fetch` идёт на `./assets/models/…`. Проверено на подпапке `/web/`. |
| Загрузка `.glb` и MIME-тип | `GLTFLoader` читает файл как `ArrayBuffer`, поэтому тип `model/gltf-binary` не обязателен; GitHub Pages может отдавать `.glb` как `application/octet-stream` — это работает. |
| Размер и лимиты Pages | Сайт с превью ≈65 МиБ (≈68 МБ): 9 GLB ≈ 51,6 МиБ (≈54 МБ), включая кофр GKA L500 и номер 7777 в каждом; `three.js` ≈ 1,9 МиБ; код страницы (`index.html` + `styles.css` + `app.js` + `fauna.js` + `serve.py` и пр.) ≈ 0,1 МиБ; 14 превью ≈ 10,9 МиБ (≈11,4 МБ). Публикуемый workflow набор без превью/README — ≈54 МиБ (≈56,5 МБ). Лимит опубликованного сайта — 1 ГБ, файла — 100 МБ; мы далеко в пределах. Мягкий лимит трафика — 100 ГБ/мес: под лоадером грузится только белый GLB (≈5,7 МБ), остальные 8 (≈46 МБ) догружаются в фоне после открытия сцены и по клику; cold-визит с полной догрузкой каталога ≈52 МБ — это ориентировочно ~1 900 таких визитов/мес до мягкого лимита, а первый экран обходится в ≈6 МБ (десятки тысяч визитов). Животные и гусь — процедурный код в `fauna.js` (≈59 КБ), внешних ассетов не добавляют. Для демо этого более чем достаточно. При желании можно оставить в `assets/models/` только нужные раскраски (и убрать лишние записи из `LIVERIES` в `app.js`). |
| Скорость первого открытия | Быстрый первый экран: под лоадером только белый GLB (≈5,7 МБ), поэтому сцена появляется за 1–3 с на обычном канале/CDN. Остальные 8 раскрасок загружаются в фоне, каждая с спиннером на кнопке; клик по ещё не догруженному варианту запускает его немедленно (выбор применится по готовности), повторное переключение — мгновенно из кеша. Для демонстрации всех 9 вариантов без ожидания рекомендуется один раз дать странице догрузить каталог (~10–20 с на широком канале) или кликнуть нужные. |
| HTTPS / смешанный контент | GitHub Pages отдаёт HTTPS; внешних запросов нет (шрифты системные, `three.js` и модели локальные), смешанного контента нет. |
| Браузеры | Нужен современный браузер с WebGL 2 и **import maps**: Chrome/Edge 89+, Firefox 108+, Safari 16.4+. На iOS/Android — актуальные браузеры. В старых браузерах страница не запустится. |
| Приватный репозиторий | GitHub Pages доступен для публичных репозиториев; для приватных — в зависимости от тарифа GitHub (Pro/Team/Enterprise). Опубликованный сайт Pages всегда публичен. |
| Кастомный домен | Не обязателен. При желании: Settings → Pages → Custom domain + файл `CNAME`; наш относительный сайт работает и на своём домене, и в подпапке. |
| Обновления | После push в `main` workflow сам пересоберёт и передеплоит сайт (~30–60 с). При варианте с веткой — обновляйте `docs/` (или корень отдельного репозитория). |
| Кэш | Workflow/Pages кэшируют статику; при обновлении моделей/кода подождите deploy и обновите страницу с очисткой кэша (Ctrl+F5). Локальный `serve.py` шлёт `Cache-Control: no-store`. |
| 404 на сайте | Проверьте: Pages включён и последний deploy зелёный; URL с завершающим `/`; имя репозитория/ветки совпадает; файлы лежат в выбранной папке (`/docs` или корень), а не в `deliverables/web` при branch-режиме; нет переименований `assets`/`vendor` (регистр важен). |

---

## Что можно не публиковать

На Pages для работы страницы нужны только:

```
index.html
styles.css
app.js
fauna.js           (10 животных и белый гусь; без него не будет фауны)
vendor/            (three.module.js, jsm/…, лицензия)
assets/models/     (9 GLB: white + 8 раскрасок)
.nojekyll
```

`preview*.png` (≈10,9 МиБ: 14 файлов, включая вид сбоку с гладким профилем, номер 7777 крупным планом, галерею новых раскрасок, кофр и его переключатель, а также 4 превью фауны: лужайка оленей, реакция оленей, погоня белого гуся за зайцем, взлёт птиц) — только для README; `README.md`, `DEPLOY_GITHUB_PAGES.md`, `deploy-github-pages.yml`, `serve.py`, `start_web.bat` — вспомогательные. Workflow из варианта 1 сам собирает минимальный набор в `_site` (без превью и README; фауна `fauna.js` в минимальный набор входит, без неё сцены животных не будет).

---

## Быстрая проверка перед публикацией

```powershell
cd D:\7Art\shptz\deliverables\web
py -3 serve.py            # откроется http://127.0.0.1:8765/
```
Убедитесь, что сцена грузится, раскраски переключаются, лес отключается. После загрузки в GitHub откройте `https://<USER>.github.io/<REPO>/` и нажмите Ctrl+F5. Если что-то не так — сначала смотрите лог workflow (**Actions → последний запуск → Deploy to GitHub Pages**).
