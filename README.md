# Shpitz WOLF / PETSUN — 3D-модель кемпера

**Онлайн-просмотр на GitHub Pages:** https://semonoffart.github.io/shpitz_wolf_3d/

![Shpitz WOLF / PETSUN на лесной поляне](deliverables/web/preview.png)

Редактируемая 3D-модель экстерьера прицепа-кемпера **Shpitz WOLF / PETSUN** (Blender 4.5 LTS) и интерактивный веб-просмотрщик «Лесная поляна».

## Что можно делать на сайте

- вращать и приближать кемпер Shpitz WOLF или Shpitz GROSS на схематической лесной поляне;
- переключать две модели и выбирать один из **15 вариантов раскраски**: заводской белый и 14 концептов;
- показывать и скрывать кофр **GKA L500 «Лось»** на дышле;
- переключать зиму и лето, отключать схематический лес и осматривать открытую поляну;
- управлять с клавиатуры: `F` — лес, `B` — кофр, `Пробел` — автовращение, `R` — сброс ракурса.

На отдельной странице [«О проекте»](https://semonoffart.github.io/shpitz_wolf_3d/o-proekte.html) собраны сравнение моделей, все раскраски, управление и ответы на частые вопросы.

Сайт полностью статический, работает без бэкенда и внешних CDN; three.js, GLB-модели и вся графика лежат локально. Счётчик просмотров Abacus и Яндекс Метрика — необязательные внешние сервисы.

## Состав репозитория

| Путь | Содержимое |
|---|---|
| [`deliverables/`](deliverables/) | Итоговые материалы: сцена Blender, экспорты GLB/FBX, студийные рендеры, концепты раскрасок и веб-приложение. |
| [`deliverables/web/`](deliverables/web/) | Интерактивный 3D-просмотрщик и страница «О проекте»: HTML/CSS/JS, локальный three.js, 30 GLB-моделей (WOLF и GROSS), превью, `robots.txt`, `sitemap.xml`. |
| [`images/`](images/) | Исходные референсы заказчика. |
| [`_work/build/`](_work/build/) | Процедурные скрипты сборки модели, экспорта, рендера и проверки импорта. |
| [`_work/tools/`](_work/tools/) | Скрипты для раскрасок, текстур, листов и анализа профиля, а также шрифты для генерации. |
| [`_work/refs/`](_work/refs/), [`_work/textures/`](_work/textures/) | Подготовленные референсы и исходные текстуры. |
| [`.github/workflows/pages.yml`](.github/workflows/pages.yml) | Автоматическая сборка и публикация сайта на GitHub Pages. |

Временные файлы Blender, логи сборки, тестовые рендеры, браузерные профили и `node_modules` в репозиторий не входят.

## Локальный запуск веб-версии

Нужен Python 3:

```powershell
cd deliverables\web
py -3 serve.py
```

Откройте адрес из консоли (по умолчанию `http://127.0.0.1:8765/`). На Windows также можно дважды щёлкнуть [`start_web.bat`](deliverables/web/start_web.bat). Открывать `index.html` напрямую через `file://` нельзя: браузер заблокирует ES-модули и загрузку GLB.

## Модель и исходники

Актуальная геометрия и раскраски находятся в `.blend`, `.glb`, `.fbx` и в [`deliverables/web/assets/models/`](deliverables/web/assets/models/). Модель построена процедурно: [`build_wolf.py`](_work/build/build_wolf.py) собирает сцену, [`finalize_scene.py`](_work/build/finalize_scene.py) упаковывает её, [`export_model.py`](_work/build/export_model.py) экспортирует Camp и Base.

```powershell
$b = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'
& $b -b --factory-startup -P _work\build\build_wolf.py -- --studio
& $b -b _work\wolf_wip.blend -P _work\build\finalize_scene.py -- --out deliverables\Shpitz_Wolf.blend
& $b -b deliverables\Shpitz_Wolf.blend -P _work\build\export_model.py -- --out deliverables
```

Для сборки нужен Blender 4.5 LTS; вспомогательным скриптам может понадобиться Python 3 с NumPy и Pillow. В репозитории сохранены исходники и входные материалы, но не промежуточные `.blend`-файлы и не окружение сборки.

## Документация

- [Полное описание модели, размеров, состава и ограничений](deliverables/README.md)
- [Руководство по веб-просмотрщику](deliverables/web/README.md)
- [Продвижение в Яндексе: что сделано и что нажать в Вебмастере](deliverables/web/SEO_YANDEX.md)
- [Инструкция по публикации на GitHub Pages](deliverables/web/DEPLOY_GITHUB_PAGES.md)

Сторонняя библиотека three.js распространяется по лицензии MIT — см. [`THREE_LICENSE.txt`](deliverables/web/vendor/THREE_LICENSE.txt).
