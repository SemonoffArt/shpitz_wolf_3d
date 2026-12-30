/* ==========================================================================
   Shpitz WOLF / PETSUN — лесная поляна
   Three.js viewer: GLB model, livery switching, schematic primitive forest.
   ========================================================================== */
import * as THREE from 'three';
import { OrbitControls } from './vendor/jsm/controls/OrbitControls.js';
import { GLTFLoader } from './vendor/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from './vendor/jsm/environments/RoomEnvironment.js';
import { createFauna } from './fauna.js?v=60';
import { createAmbientMusic } from './music.js';
import { createWinter, createCamperSnow, createCamperDecor } from './winter.js?v=60';

/* ── Livery catalogue ─────────────────────────────────────────────────── */
const LIVERIES = [
  {
    id: 'white', file: 'livery_white.glb',
    dock: 'Белый', dockSub: 'заводской',
    name: 'Заводской белый', sub: 'White gelcoat · база поставки', badge: 'База', index: 'База · 00 / 14',
    desc: 'Белоснежный глянцевый стеклопластик без цветных полос и наклеек — исходное исполнение модели. Чёрный контур борта, тёмные рамы и стекло остаются графикой.',
    palette: [['белоснежный', '#F6F1E6'], ['графит', '#30343A'], ['стекло', '#1F2D35']],
    note: 'Маркиза, номер и ступень — как в Camp-версии.',
    dots: ['#F6F1E6', '#30343A', '#4C6A58'],
  },
  {
    id: '01_dune', file: 'livery_01_dune.glb',
    dock: 'Дюна', dockSub: 'Dune',
    name: '«Дюна»', sub: 'Dune · живописный минимализм', badge: 'Концепт 01', index: '01 / 14',
    desc: 'Тёплый ivory-кузов; на обоих бортах у кормы — охра-солнце и три волны дюн. Волны огибают низ носа; на корме солнце убрано — остались только те же три полосы дюн под панорамным окном, на одной высоте с бортами.',
    palette: [['ivory', '#F6F1E6'], ['охра', '#DBA13E'], ['персик', '#F0C9A4'], ['тауп', '#9A8D79'], ['песок', '#D7C49D']],
    note: 'Солнце Ø 49 см на бортах, Ø 40 см на носу; на корме солнца нет. Маркиза — тауп.',
    dots: ['#F6F1E6', '#DBA13E', '#F0C9A4', '#9A8D79', '#D7C49D'],
  },
  {
    id: '02_ochre', file: 'livery_02_ochre.glb',
    dock: 'Охра', dockSub: 'Ochre Line',
    name: '«Охра»', sub: 'Ochre Line · графический минимализм', badge: 'Концепт 02', index: '02 / 14',
    desc: 'Ivory-кузов и одна широкая охра-полоса по нижней трети, которая обходит все четыре стороны: борта, корму и нос. Над ней — тонкая тауп-линия.',
    palette: [['ivory', '#F6F1E6'], ['охра', '#DBA13E'], ['тауп', '#9A8D79'], ['тёмный тауп', '#655C50'], ['ivory', '#F6F1E6']],
    note: 'Полоса 19 см + линия 3 см по кругу. Маркиза — тёмный тауп.',
    dots: ['#F6F1E6', '#DBA13E', '#9A8D79', '#655C50'],
  },
  {
    id: '03_clay', file: 'livery_03_clay.glb',
    dock: 'Глина', dockSub: 'Clay',
    name: '«Глина»', sub: 'Clay Two-Tone · цветовой блок', badge: 'Концепт 03', index: '03 / 14',
    desc: 'Двухцветный кузов по всем сторонам: тёплый ivory сверху и персиково-глиняный ниже 1.38 м. По стыку — тауп-линия и охра-волосок, огибающие корму и нос.',
    palette: [['ivory', '#F6F1E6'], ['глина', '#E8BC96'], ['тауп', '#9A8D79'], ['охра', '#DBA13E'], ['песок', '#D2C2A4']],
    note: 'Стык цветов 1.38 м по кругу; лючки в цвет низа. Маркиза — песок.',
    dots: ['#F6F1E6', '#E8BC96', '#9A8D79', '#DBA13E', '#D2C2A4'],
  },
  {
    id: '04_quiet', file: 'livery_04_quiet.glb',
    dock: 'Тихий тауп', dockSub: 'Quiet Taupe',
    name: '«Тихий тауп»', sub: 'Quiet Taupe · земляной премиум', badge: 'Концепт 04', index: '04 / 14',
    desc: 'Приглушённый двухцвет: песочный верх и тауповый низ до 1.24 м. Тонкая ivory-линия и охра-волосок огибают корму и нос.',
    palette: [['песок', '#D9C7A3'], ['тауп', '#958875'], ['ivory', '#F3EDE0'], ['охра', '#D79E3C'], ['тёмный тауп', '#5D554B']],
    note: 'Стык цветов 1.24 м по кругу; лючки в цвет низа. Маркиза — тёмный тауп.',
    dots: ['#D9C7A3', '#958875', '#F3EDE0', '#D79E3C', '#5D554B'],
  },
  {
    id: '05_sage', file: 'livery_05_sage.glb',
    dock: 'Шалфей', dockSub: 'Sage',
    name: '«Шалфей»', sub: 'Sage & Oat · ботанический минимализм', badge: 'Концепт 05', index: '05 / 14',
    desc: 'Овсяно-ivory верх и приглушённый шалфейный низ до 1.28 м по всем сторонам. По стыку — охра-линия и тауп-волосок.',
    palette: [['овёс/ivory', '#F2ECDD'], ['шалфей', '#7E9075'], ['тёмный шалфей', '#55664F'], ['охра', '#D9A441'], ['ivory', '#F5F0E4']],
    note: 'Стык цветов 1.28 м по кругу; лючки в цвет низа. Маркиза — тёмный лесной зелёный.',
    dots: ['#F2ECDD', '#7E9075', '#55664F', '#D9A441', '#F5F0E4'],
  },
  {
    id: '06_terracotta', file: 'livery_06_terracotta.glb',
    dock: 'Терракота', dockSub: 'Terracotta',
    name: '«Терракота»', sub: 'Terracotta · тёплый монохром', badge: 'Концепт 06', index: '06 / 14',
    desc: 'Полностью терракотовый кузов; по нижней трети — ivory-линия и золотой волосок. Дверь в цвет кузова, лючки и плафон — ivory.',
    palette: [['терракота', '#B65F43'], ['тёмная терракота', '#8A3F2A'], ['ivory', '#F6F1E6'], ['золото/охра', '#DBA13E'], ['эспрессо', '#3B2A22']],
    note: 'Монохром: терракота + ivory-линия и золотой волосок по кругу. Лючки ivory. Маркиза — эспрессо.',
    dots: ['#B65F43', '#8A3F2A', '#F6F1E6', '#DBA13E', '#3B2A22'],
  },
  {
    id: '07_slate', file: 'livery_07_slate.glb',
    dock: 'Сланец', dockSub: 'Slate',
    name: '«Сланец»', sub: 'Mist & Slate · северный минимализм', badge: 'Концепт 07', index: '07 / 14',
    desc: 'Холодный двухцвет: светло-туманный серо-голубой верх и глубокий сланец ниже 1.30 м. По стыку — ivory-линия и латунно-охристый волосок.',
    palette: [['туман', '#C9D3D2'], ['сланец', '#3E4E5A'], ['тёмный сланец', '#2A3742'], ['латунь/охра', '#D2A24A'], ['ivory', '#F3EFE5']],
    note: 'Стык цветов 1.30 м по кругу; лючки в цвет низа. Маркиза — тёмный сланец.',
    dots: ['#C9D3D2', '#3E4E5A', '#2A3742', '#D2A24A', '#F3EFE5'],
  },
  {
    id: '08_bordeaux', file: 'livery_08_bordeaux.glb',
    dock: 'Бордо', dockSub: 'Bordeaux',
    name: '«Бордо»', sub: 'Bordeaux & Brass · винный премиум', badge: 'Концепт 08', index: '08 / 14',
    desc: 'Глубокий винно-бордовый кузов с ivory-дверью, лючками и плафоном. По нижней трети — латунно-охристая полоса и ivory-волосок.',
    palette: [['бордо', '#5C2735'], ['тёмное бордо', '#3E1822'], ['ivory', '#F3EAD8'], ['золото/охра', '#DBA13E'], ['графит', '#2C2A2A']],
    note: 'Полный цвет кузова; дверь и лючки ivory, полоса и волосок идут по кругу. Маркиза — графит.',
    dots: ['#5C2735', '#3E1822', '#F3EAD8', '#DBA13E', '#2C2A2A'],
  },
  {
    id: '09_sunset', file: 'livery_09_sunset.glb',
    dock: 'Закат', dockSub: 'Sunset',
    name: '«Закат»', sub: 'Sunset Ridge · плакатный минимализм', badge: 'Постер 09', index: '09 / 14',
    desc: 'Кремовый кузов и большое охристое солнце над терракотовым хребтом: три яруса гор охватывают оба борта, нос и корму. На главной вершине — кремовая снежная шапка, у подножия — тёмно-синие ели; на корме маленькое солнце встаёт над панорамным окном.',
    palette: [['крем', '#F3E8D2'], ['охра-солнце', '#E5883D'], ['терракота', '#D06449'], ['хвойный тиль', '#4C7076'], ['ночной тиль', '#223540']],
    note: 'Печатный пейзаж без градиентов: пять плоских красок, матовая печать. Маркиза — глубокий хвойный тиль.',
    dots: ['#F3E8D2', '#E5883D'],
  },
  {
    id: '10_sail', file: 'livery_10_sail.glb',
    dock: 'Парус', dockSub: 'Sail',
    name: '«Парус»', sub: 'Sail & Still · морской минимализм', badge: 'Постер 10', index: '10 / 14',
    desc: 'Бледно-пудровое небо, песчаный горизонт и глубокая тиль-зелёная вода в нижней части кузова. На бортах — белый парусник с красным корпусом, отражением и тонкой пеной, у горизонта — тёмные острова; на носу и корме — свои миниатюрные сцены.',
    palette: [['пудра', '#EFDCD7'], ['песок', '#D9B48C'], ['тиль-зелёный', '#4F696A'], ['белый', '#FAF7EF'], ['сигнальный', '#D8412C']],
    note: 'Вода занимает низ до 1,43 м по кругу; маркиза и лючки — тиль-зелёные.',
    dots: ['#EFDCD7', '#4F696A'],
  },
  {
    id: '11_fuji', file: 'livery_11_fuji.glb',
    dock: 'Фудзи', dockSub: 'Fuji',
    name: '«Фудзи»', sub: 'Fuji & Bloom · японский плакат', badge: 'Постер 11', index: '11 / 14',
    desc: 'Светло-мятное небо, коралловая Фудзи с кремовой снежной шапкой и тонкая тёмно-тилевая линия у подножия. Над окнами обоих бортов тянется ветка сакуры с розовыми цветами, над кормой и по склонам — опавшие лепестки.',
    palette: [['мятный', '#C6DAD6'], ['коралл', '#CF6659'], ['крем', '#F4EDDC'], ['пудровая роза', '#F1BEC7'], ['графит-тиль', '#273A3A']],
    note: 'Гора, ветка и лепестки — плоские матовые плоскости. Маркиза — глубокий тиль.',
    dots: ['#C6DAD6', '#CF6659'],
  },
  {
    id: '12_peaks', file: 'livery_12_peaks.glb',
    dock: 'Хребет', dockSub: 'Peaks',
    name: '«Хребет»', sub: 'Layered Peaks · геометрический пейзаж', badge: 'Постер 12', index: '12 / 14',
    desc: 'Кремовое небо и большое солнце из четырёх красно-оранжевых сегментов, перед ним — наложенные бирюзово-хвойные пики с кремовой гранью и тёмной полосой ельника. На корме солнце поднято над окном, на носу — опускается к хребту.',
    palette: [['крем', '#F0E4CC'], ['красно-оранжевый', '#E98A2C'], ['бирюзовый', '#6E9E9D'], ['хвойный тиль', '#42777C'], ['ночной тиль', '#1D3B41']],
    note: 'Печать в пять красок: сегментное солнце, трёхслойные пики, кремовая грань. Маркиза — тиль.',
    dots: ['#F0E4CC', '#E98A2C'],
  },
  {
    id: '13_avant', file: 'livery_13_avant.glb',
    dock: 'Авангард', dockSub: 'Print',
    name: '«Авангард»', sub: 'Constructivist Print · графический плакат', badge: 'Постер 13', index: '13 / 14',
    desc: 'Тёплый бумажный кузов и конструктивистская композиция: большая красная луна, пересекающие её чернильные балки, холодный серый полублок и тонкие красные и чёрные линии. Над окнами — несколько штрихов и красная точка; у кормы и носа графика продолжается.',
    palette: [['бумага', '#F1ECE4'], ['сигнальный красный', '#D12836'], ['чернила', '#1D2430'], ['холодный серый', '#A9B3BF'], ['белая бумага', '#F7F3EC']],
    note: 'Три плоские краски: бумага, киноварь и чернила. Маркиза — чернильная.',
    dots: ['#D12836', '#1D2430'],
  },
  {
    id: '14_balloons', file: 'livery_14_balloons.glb',
    dock: 'Полёт', dockSub: 'Balloons',
    name: '«Полёт»', sub: 'Balloon Study · оливковый минимализм', badge: 'Постер 14', index: '14 / 14',
    desc: 'Приглушённый оливково-шалфейный кузов и связка пересекающихся шаров: горчичный, красный, кирпичный, оливковый, тёмный тиль и мох. Тонкие чернильные нити сходятся к одному узлу и тянутся вниз; над окном борта парит крошечный шар, на носу и корме — свои связки.',
    palette: [['шалфей', '#CBC8A5'], ['горчица', '#D29C38'], ['глубокий красный', '#C13D32'], ['олива', '#87994F'], ['тёмный мох', '#63733F']],
    note: 'Семь шаров в связке и один крошечный шар над окном на каждой стороне. Маркиза — тёмный мох.',
    dots: ['#CBC8A5', '#D29C38'],
  },
];

/* ── Trailer catalogue: two bodies, one shared set of livery themes ──────
   WOLF uses the original livery_*.glb assets; GROSS uses identically named
   gross_*.glb assets baked with the same 14 colour concepts (+ white).  The
   selected livery id is preserved when the visitor switches the trailer. */
const MODELS = {
  wolf: { id: 'wolf', name: 'WOLF', brand: 'SHPITZ WOLF', title: 'Shpitz WOLF', filePrefix: 'livery_', moduleMm: 3100 },
  gross: { id: 'gross', name: 'GROSS', brand: 'SHPITZ GROSS', title: 'Shpitz GROSS', filePrefix: 'gross_', moduleMm: 2800 },
};
// Turn 47: version GLB URLs so browsers pick up re-exported models instead of
// serving a stale cached GROSS/WOLF file after a deployment.
const MODEL_ASSET_VERSION = '56';
function modelUrl(file) { return './assets/models/' + file + '?v=' + MODEL_ASSET_VERSION; }
function vehicleKey(model, id) { return model + ':' + id; }
function modelFile(livery, model) {
  if (model !== 'gross') return livery.file;
  // GROSS assets: gross_white.glb + gross_livery_<theme>.glb (same 14 themes)
  return livery.id === 'white' ? 'gross_white.glb' : 'gross_' + livery.file;
}

/* ── DOM helpers ──────────────────────────────────────────────────────── */
const $ = (id) => document.getElementById(id);
const appEl = $('app');
const canvas = $('scene');
const loaderEl = $('loader');
const loaderBar = $('loaderBar');
const loaderPct = $('loaderPct');
const loaderStatus = $('loaderStatus');
const liveryList = $('liveryList');
const liveryInfo = $('liveryInfo');
const forestToggle = $('forestToggle');
const forestState = $('forestState');
const spinToggle = $('spinToggle');
const resetView = $('resetView');
const sceneCaptionText = $('sceneCaptionText');
const musicToggle = $('musicToggle');
const loveToggle = $('loveToggle');
const seasonWinterBtn = $('seasonWinter');
const seasonSummerBtn = $('seasonSummer');
const modelWolfBtn = $('modelWolf');
const modelGrossBtn = $('modelGross');
const brandOverline = $('brandOverline');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const faunaTip = $('faunaTip');
const faunaTipName = $('faunaTipName');

function setLoader(pct, text) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  if (loaderBar) loaderBar.style.width = p + '%';
  if (loaderPct) loaderPct.textContent = p + '%';
  if (text && loaderStatus) loaderStatus.textContent = text;
}
function showFatal(message) {
  loaderEl.classList.remove('hidden');
  loaderEl.classList.add('error');
  loaderEl.style.opacity = '1';
  loaderEl.style.visibility = 'visible';
  loaderEl.style.pointerEvents = 'auto';
  if (loaderStatus) loaderStatus.textContent = message;
  if (loaderPct) loaderPct.textContent = '';
  const hint = $('fileHint');
  if (hint) {
    hint.hidden = false;
    hint.innerHTML = '<strong>Не удалось запустить 3D-сцену.</strong> Откройте страницу через локальный сервер: ' +
      'дважды щёлкните <code>start_web.bat</code> в папке <code>web</code> или выполните <code>python serve.py</code> ' +
      'и перейдите по адресу из консоли. Для WebGL нужен современный браузер с включённым аппаратным ускорением.';
  }
}

/* ── Renderer / scene / camera ────────────────────────────────────────── */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (err) {
  showFatal('WebGL недоступен в этом браузере.');
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xefe5ce, 22, 105);

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 240);
// camera sits above the target; the offset direction is reused for all aspect ratios
const HOME_TARGET = new THREE.Vector3(0.0, 1.05, 0.0);
const HOME_OFFSET = new THREE.Vector3(4.95, 1.44, 5.35);
const HOME_DIR = HOME_OFFSET.clone().normalize();
const HOME_PITCH = Math.atan2(HOME_OFFSET.y, Math.hypot(HOME_OFFSET.x, HOME_OFFSET.z));

function responsiveCam() {
  const a = window.innerWidth / Math.max(1, window.innerHeight);
  // Portrait phones / tablets: frame the camper together with the right-hand
  // meadow glade so the forest animals are visible in the very first view.
  // Keep the portrait camera safely inside the clearing (short orbit radius)
  // and widen the vertical FOV instead: the whole camper plus the rear-right
  // glade fit in the first frame even while the view auto-rotates.
  if (a < 0.72) return { fov: 86, dist: 8.8, offset: [0.60, -0.15, -0.90], maxDist: 10.2 };
  if (a < 1.0) return { fov: 66, dist: 9.2, offset: [0.60, -0.10, -0.90], maxDist: 10.8 };
  if (a < 1.35) return { fov: 41, dist: 8.1 };
  // Landscape home framing backs off a little so the larger goat standing on
  // the snow-covered roof (horns at ≈3.72 m) fits in full above the roofline.
  return { fov: 36, dist: 9.55 };
}

const _homeTarget = new THREE.Vector3();
function homeView() {
  const cfg = responsiveCam();
  const off = cfg.offset || [0, 0, 0];
  _homeTarget.set(HOME_TARGET.x + off[0], HOME_TARGET.y + off[1], HOME_TARGET.z + off[2]);
  return { ...cfg, target: _homeTarget };
}

function updateHorizonCss(fov) {
  const horizon = 0.5 - (Math.tan(HOME_PITCH) / Math.tan(THREE.MathUtils.degToRad(fov) / 2)) * 0.5;
  document.documentElement.style.setProperty('--horizon', (Math.max(0.06, Math.min(0.46, horizon)) * 100).toFixed(1) + '%');
}

function setHomeCamera() {
  const { fov, dist, target, maxDist } = homeView();
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.position.copy(target).addScaledVector(HOME_DIR, dist);
  controls.target.copy(target);
  controls.maxDistance = maxDist || 9.6;
  controls.update();
  updateHorizonCss(fov);
}
camera.position.copy(HOME_TARGET).addScaledVector(HOME_DIR, 9.55);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME_TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
// Gentle manual orbit; the automatic orbit below is slower still so the
// meadow reads calmly and manual rotation does not feel rushed.
controls.rotateSpeed = 0.64;
controls.zoomSpeed = 0.8;
controls.enablePan = false;
controls.minDistance = 4.2;
controls.maxDistance = 9.6;
controls.minPolarAngle = 0.22;
controls.maxPolarAngle = 1.49;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.48;
controls.update();
setHomeCamera();

/* soft environment for metals / clearcoat reflections */
try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();
} catch (err) {
  console.warn('Environment map unavailable:', err);
}

/* ── Lights ───────────────────────────────────────────────────────────── */
const hemi = new THREE.HemisphereLight(0xe0ecf0, 0x62684e, 1.08);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffd7a4, 2.35);
sun.position.set(6.8, 9.4, 6.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -11.5;
sun.shadow.camera.right = 11.5;
sun.shadow.camera.top = 11.5;
sun.shadow.camera.bottom = -11.5;
sun.shadow.camera.near = 1.0;
sun.shadow.camera.far = 34;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 3.2;
scene.add(sun);
scene.add(sun.target);
sun.target.position.set(0, 0.6, 0);

const fill = new THREE.DirectionalLight(0xc9dfea, 1.12);
fill.position.set(-6.0, 5.0, -5.5);
scene.add(fill);

const warmBounce = new THREE.DirectionalLight(0xffe1bb, 0.36);
warmBounce.position.set(2.0, 1.8, 7.5);
scene.add(warmBounce);

/* ── Deterministic helpers ────────────────────────────────────────────── */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = mulberry32(20261217);
const rr = (a, b) => a + (b - a) * R();
const pick = (arr) => arr[Math.floor(R() * arr.length) % arr.length];

/* ── Terrain: clearing + forest floor + far hills ─────────────────────── */
function makeGroundTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2, cy = S / 2, rad = S / 2;
  g.fillStyle = '#4d5f42';
  g.fillRect(0, 0, S, S);

  // clearing: warm dry meadow -> sage grass -> olive forest floor
  const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
  grd.addColorStop(0.000, '#d9cb9b');
  grd.addColorStop(0.055, '#d5c693');
  grd.addColorStop(0.100, '#c5b986');
  grd.addColorStop(0.128, '#b1ad7a');
  grd.addColorStop(0.160, '#929c68');
  grd.addColorStop(0.205, '#788959');
  grd.addColorStop(0.300, '#657750');
  grd.addColorStop(0.520, '#596b49');
  grd.addColorStop(0.780, '#4f6042');
  grd.addColorStop(1.000, '#48583d');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);

  const r2 = mulberry32(77123);
  // painterly soft patches: straw & grass at the clearing edge, moss in forest
  for (let i = 0; i < 340; i++) {
    const a = r2() * Math.PI * 2;
    const radius = Math.sqrt(r2()) * rad * 0.99;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    const e = radius / rad;
    let col;
    if (e < 0.125) {
      const warm = r2() < 0.55;
      col = warm
        ? `rgba(${210 + Math.floor(r2() * 24)},${190 + Math.floor(r2() * 22)},${138 + Math.floor(r2() * 26)},${0.07 + r2() * 0.10})`
        : `rgba(${128 + Math.floor(r2() * 28)},${140 + Math.floor(r2() * 24)},${86 + Math.floor(r2() * 22)},${0.07 + r2() * 0.09})`;
    } else if (e < 0.26) {
      col = `rgba(${96 + Math.floor(r2() * 30)},${118 + Math.floor(r2() * 28)},${72 + Math.floor(r2() * 22)},${0.08 + r2() * 0.09})`;
    } else {
      col = `rgba(${46 + Math.floor(r2() * 26)},${68 + Math.floor(r2() * 26)},${40 + Math.floor(r2() * 20)},${0.08 + r2() * 0.10})`;
    }
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, 14 + r2() * 88, 10 + r2() * 54, r2() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // small speckles (grass clumps, dry stems, moss)
  for (let i = 0; i < 2600; i++) {
    const a = r2() * Math.PI * 2;
    const radius = Math.sqrt(r2()) * rad * 0.98;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    const e = radius / rad;
    const s = 0.7 + r2() * 2.4;
    if (e < 0.135) {
      g.fillStyle = r2() < 0.5 ? `rgba(116,104,65,${0.05 + r2() * 0.09})` : `rgba(242,226,180,${0.05 + r2() * 0.09})`;
    } else {
      g.fillStyle = r2() < 0.55 ? `rgba(42,60,36,${0.06 + r2() * 0.10})` : `rgba(174,176,116,${0.04 + r2() * 0.08})`;
    }
    g.beginPath();
    g.arc(x, y, s, 0, Math.PI * 2);
    g.fill();
  }
  // faint warm path sweeping past the caravan
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.24);
  const p = g.createLinearGradient(-rad * 0.12, 0, rad * 0.14, 0);
  p.addColorStop(0, 'rgba(232,216,176,0)');
  p.addColorStop(0.5, 'rgba(235,220,180,0.15)');
  p.addColorStop(1, 'rgba(232,216,176,0)');
  g.fillStyle = p;
  g.beginPath();
  g.ellipse(8, 18, rad * 0.115, rad * 0.62, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

const groundMat = new THREE.MeshStandardMaterial({
  map: makeGroundTexture(), roughness: 1.0, metalness: 0.0, envMapIntensity: 0.25,
});
const ground = new THREE.Mesh(new THREE.CircleGeometry(86, 96), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = 0;
ground.receiveShadow = true;
scene.add(ground);

// Low-poly distant hills (always visible; give a horizon when the forest is off)
const hillMats = [
  new THREE.MeshStandardMaterial({ color: 0x78938c, roughness: 1, flatShading: true, envMapIntensity: 0.2 }),
  new THREE.MeshStandardMaterial({ color: 0x6b8782, roughness: 1, flatShading: true, envMapIntensity: 0.2 }),
  new THREE.MeshStandardMaterial({ color: 0x88a29b, roughness: 1, flatShading: true, envMapIntensity: 0.2 }),
];
const HILL_SUMMER = hillMats.map((m) => m.color.getHex());
const HILL_WINTER = [0x96adc2, 0x829bb4, 0xb3c6d6];
(function addHills() {
  const hillGeo = new THREE.SphereGeometry(1, 8, 5);
  const defs = [
    [-46, -1.8, -38, 34, 6.4, 22, 0], [38, -2.0, -46, 38, 6.9, 24, 1],
    [-56, -1.6, 14, 32, 5.8, 20, 2], [50, -1.9, 26, 34, 6.3, 22, 0],
    [8, -2.0, -60, 36, 6.6, 23, 1], [-16, -1.8, 56, 32, 5.8, 21, 2],
  ];
  for (const [x, y, z, sx, sy, sz, mi] of defs) {
    const m = new THREE.Mesh(hillGeo, hillMats[mi]);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.y = rr(0, 6.28);
    scene.add(m);
  }
})();

/* ── Schematic forest: simple primitives ──────────────────────────────── */
const forestGroup = new THREE.Group();
forestGroup.name = 'SchematicForest';
scene.add(forestGroup);
// meadow details (grass, wildflowers, stones) stay when the forest is switched off
const meadowGroup = new THREE.Group();
meadowGroup.name = 'MeadowDetails';
scene.add(meadowGroup);
// approximated trunks / bushes / rocks for fauna navigation (filled in buildForest)
const navObstacles = [];

const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({
  color, roughness: 0.94, metalness: 0.0, flatShading: true, envMapIntensity: 0.22, ...extra,
});

const FOREST = {
  trunk: flat(0x6d543b),
  trunkDark: flat(0x5b4733),
  bark: flat(0x755a40),
  woodCut: flat(0xc9aa7a),
  pines: [flat(0x3d5944), flat(0x47664b), flat(0x506f50), flat(0x38513f), flat(0x5a7754)],
  leaves: [flat(0x7e915b), flat(0x8f9f64), flat(0x9caa6d), flat(0x6f8754), flat(0x87975f)],
  autumn: [flat(0xd19a4a), flat(0xc98a41), flat(0xd9ac5c)],
  bushes: [flat(0x758b56), flat(0x8b9b61), flat(0x9a9e6a), flat(0xb0894e)],
  rocks: [flat(0x999384), flat(0xaba593), flat(0x838175), flat(0xb7b09d)],
  stumpTop: flat(0xd2b687),
  mushroomStem: flat(0xefe2c4),
  mushroomCap: flat(0xc76b45),
  embers: flat(0x5e4030),
};

// Save the summer palette once; the winter mode re-tints the same shared
// materials (all forest objects switch together, no geometry rebuild).
const FOREST_SUMMER = {};
for (const [key, val] of Object.entries(FOREST)) {
  FOREST_SUMMER[key] = Array.isArray(val) ? val.map((m) => m.color.getHex()) : val.color.getHex();
}
const FOREST_WINTER = {
  pines: [0x234a43, 0x2b574e, 0x336258, 0x1e423e, 0x3b6d5e],
  leaves: [0x93a18d, 0xa6b19a, 0xb7bea9, 0x859581, 0xa9af97],
  autumn: [0xc8934f, 0xbe8245, 0xd5a765],
  bushes: [0xb6c4c9, 0xa4b4bd, 0xcbd3d2, 0xc09556],
  rocks: [0xaab6bf, 0xbfc9d0, 0x94a3ae, 0xd3dade],
  trunk: 0x58483a,
  trunkDark: 0x493c31,
  bark: 0x5d4b3b,
};

// Collected while the schematic forest is built, then handed to winter.js.
const coniferTrees = [];
const deciduousTrees = [];
const deciduousLeaves = [];
const snowRocks = [];
const seasonalRefs = { grass: null, flowers: null };

const GEO = {
  trunk: new THREE.CylinderGeometry(0.10, 0.17, 1.95, 6, 1),
  pineCones: [
    new THREE.ConeGeometry(1.36, 1.68, 7, 1),
    new THREE.ConeGeometry(1.08, 1.48, 7, 1),
    new THREE.ConeGeometry(0.80, 1.32, 7, 1),
    new THREE.ConeGeometry(0.50, 1.08, 7, 1),
  ],
  pineY: [1.92, 2.80, 3.60, 4.34],
  ico: new THREE.IcosahedronGeometry(1.22, 0),
  icoSmall: new THREE.DodecahedronGeometry(0.55, 0),
  rock: new THREE.DodecahedronGeometry(0.62, 0),
  grass: new THREE.ConeGeometry(0.055, 0.50, 4, 1),
  flower: new THREE.IcosahedronGeometry(0.055, 0),
};

function addConifer(group, scale, pineSet, trunkMat = FOREST.trunk) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(GEO.trunk, trunkMat);
  trunk.position.y = 0.975;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);
  GEO.pineCones.forEach((geo, i) => {
    const mats = pineSet;
    const m = new THREE.Mesh(geo, mats[(i + Math.floor(scale * 10)) % mats.length]);
    m.position.y = GEO.pineY[i];
    m.rotation.y = rr(0, Math.PI * 2);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });
  g.scale.set(scale * rr(0.9, 1.08), scale * rr(0.94, 1.12), scale * rr(0.9, 1.08));
  g.rotation.y = rr(0, Math.PI * 2);
  group.add(g);
  coniferTrees.push(g);
  return g;
}

function addDeciduous(group, scale, leafSet, trunkMat = FOREST.trunkDark) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(GEO.trunk, trunkMat);
  trunk.position.y = 0.975;
  trunk.scale.set(1.25, 1.12, 1.25);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(GEO.ico, leafSet[0]);
  c1.position.set(0, 3.02, 0);
  c1.scale.set(rr(1.22, 1.62), rr(1.02, 1.32), rr(1.18, 1.52));
  c1.rotation.set(rr(-0.2, 0.2), rr(0, 6.28), rr(-0.18, 0.18));
  c1.castShadow = true; c1.receiveShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(GEO.ico, leafSet[1 % leafSet.length]);
  c2.position.set(rr(-0.75, 0.75), rr(3.78, 4.25), rr(-0.7, 0.7));
  c2.scale.set(rr(0.76, 1.06), rr(0.7, 0.96), rr(0.76, 1.04));
  c2.rotation.set(rr(0, 3), rr(0, 6.28), rr(0, 3));
  c2.castShadow = true; c2.receiveShadow = true;
  g.add(c2);

  const c3 = new THREE.Mesh(GEO.ico, leafSet[(2) % leafSet.length]);
  c3.position.set(rr(-0.65, 0.65), rr(2.62, 2.95), rr(-0.7, 0.7));
  c3.scale.set(rr(0.56, 0.84), rr(0.55, 0.78), rr(0.58, 0.86));
  c3.rotation.set(rr(0, 3), rr(0, 6.28), rr(0, 3));
  c3.castShadow = true; c3.receiveShadow = true;
  g.add(c3);

  g.scale.set(scale, scale * rr(0.94, 1.08), scale);
  g.rotation.y = rr(0, Math.PI * 2);
  group.add(g);
  deciduousTrees.push(g);
  deciduousLeaves.push(c1, c2, c3);
  return g;
}

// Campfire-stump cluster: moved 0.59 m away from the fire (mostly to its
// right, +0.55 / -0.20) so the stone ring and flames have breathing room.
const STUMP_POS = { x: 4.40, z: 3.10 };
(function buildForest() {
  // three rings of trees; near ring frames the clearing, far rings add depth
  const rings = [
    { n: 24, r0: 10.4, r1: 12.3, s0: 0.76, s1: 1.16, offset: 0.15 },
    { n: 22, r0: 13.2, r1: 17.0, s0: 0.92, s1: 1.34, offset: 0.36 },
    { n: 18, r0: 18.0, r1: 24.5, s0: 1.02, s1: 1.52, offset: 0.60 },
  ];
  let idx = 0;
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2 + ring.offset + rr(-0.11, 0.11);
      const r = rr(ring.r0, ring.r1);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const scale = rr(ring.s0, ring.s1);
      const kind = (i + ri) % 3 === 1 ? 'leaf' : 'pine';
      let g;
      if (kind === 'leaf') {
        const autumn = (i === 4 || i === 11 || i === 16) && ri < 2;
        g = addDeciduous(forestGroup, scale * rr(0.9, 1.06), autumn ? FOREST.autumn : FOREST.leaves,
          R() < 0.5 ? FOREST.trunk : FOREST.trunkDark);
      } else {
        g = addConifer(forestGroup, scale, FOREST.pines, R() < 0.55 ? FOREST.trunk : FOREST.trunkDark);
      }
      g.position.set(x, -0.03, z);
      navObstacles.push({ x, z, r: 0.52 * scale, kind: 'tree' });
      // slight lean, away from the clearing centre
      g.rotation.x = -Math.sin(a) * rr(0.0, 0.035);
      g.rotation.z = Math.cos(a) * rr(0.0, 0.035);
      idx++;
    }
  });

  // bushes around the clearing edge
  const bushMats = FOREST.bushes;
  for (let i = 0; i < 26; i++) {
    const a = rr(0, Math.PI * 2);
    const near = i < 7;
    const r = near ? rr(6.9, 7.8) : rr(8.3, 10.6);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const bg = new THREE.Group();
    const n = 1 + Math.floor(rr(0, 2.8));
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(GEO.icoSmall, R() < 0.16 ? FOREST.autumn[0] : pick(bushMats.slice(0, 3)));
      const s = rr(0.62, 1.2) * (near ? 0.8 : 1.0);
      m.position.set(rr(-0.36, 0.36), s * 0.34, rr(-0.32, 0.32));
      m.scale.set(s * rr(0.95, 1.35), s * rr(0.7, 0.95), s * rr(0.95, 1.35));
      m.rotation.set(rr(0, 3), rr(0, 6.28), rr(0, 3));
      m.castShadow = true; m.receiveShadow = true;
      bg.add(m);
    }
    bg.position.set(x, 0.0, z);
    navObstacles.push({ x, z, r: 0.42 + 0.17 * n, kind: 'bush' });
    forestGroup.add(bg);
  }

  // rocks
  // One small inner rock beside the stump and the big yellow boulder was
  // removed on request (4.43, 5.40).  Keep generating all 13 slots and every
  // RNG call so all other procedural forest/meadow objects stay identical;
  // just do not add this rock to the scene, the nav grid or the snow caps.
  const removedRock = (x, z) => Math.hypot(x - 4.43, z - 5.40) < 0.05;
  for (let i = 0; i < 13; i++) {
    const a = rr(0, Math.PI * 2);
    const r = i < 3 ? rr(6.2, 7.4) : rr(8.2, 10.8);
    const s = rr(0.32, 0.86);
    const rock = new THREE.Mesh(GEO.rock, pick(FOREST.rocks));
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const omit = removedRock(cx, cz);
    rock.position.set(cx, s * 0.25, cz);
    if (!omit) navObstacles.push({ x: cx, z: cz, r: 0.85 * s + 0.12, kind: 'rock' });
    rock.scale.set(s * rr(0.85, 1.35), s * rr(0.55, 0.82), s * rr(0.85, 1.35));
    rock.rotation.set(rr(-0.3, 0.3), rr(0, 6.28), rr(-0.3, 0.3));
    rock.castShadow = true;
    rock.receiveShadow = true;
    if (!omit) {
      meadowGroup.add(rock);
      snowRocks.push(rock);
    }
  }

  // grass tufts (instanced simple cones)
  const blades = 760;
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0, envMapIntensity: 0.18 });
  const grass = new THREE.InstancedMesh(GEO.grass, grassMat, blades);
  grass.castShadow = false;
  grass.receiveShadow = false;
  grass.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const gCols = ['#9ca568', '#b4ad74', '#83925a', '#c4b47e', '#8f9c66', '#a7a271'];
  let gi = 0;
  for (let c = 0; c < 190 && gi < blades; c++) {
    const a = rr(0, Math.PI * 2);
    const r = c < 34 ? rr(3.4, 6.4) : rr(6.4, 10.6);
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    // keep the area directly under the caravan tidy
    if (Math.abs(cx) < 2.45 && Math.abs(cz) < 1.55) continue;
    const n = 3 + Math.floor(rr(0, 3.6));
    for (let k = 0; k < n && gi < blades; k++) {
      const s = rr(0.55, 1.35);
      dummy.position.set(cx + rr(-0.18, 0.18), 0.25 * 0.5 * s, cz + rr(-0.18, 0.18));
      dummy.rotation.set(rr(-0.16, 0.16), rr(0, 6.28), rr(-0.16, 0.16));
      dummy.scale.set(rr(0.75, 1.3), s, rr(0.75, 1.3));
      dummy.updateMatrix();
      grass.setMatrixAt(gi, dummy.matrix);
      grass.setColorAt(gi, new THREE.Color(pick(gCols)).multiplyScalar(rr(0.86, 1.06)));
      gi++;
    }
  }
  grass.count = gi;
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  meadowGroup.add(grass);
  seasonalRefs.grass = grass;

  // tiny wildflowers dotted in the grass
  const flowers = new THREE.InstancedMesh(GEO.flower,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, envMapIntensity: 0.2, flatShading: true }), 42);
  flowers.frustumCulled = false;
  const fCols = ['#f8ecc8', '#f3dca0', '#eec36f', '#fff6e0'];
  let fi = 0;
  for (let i = 0; i < 170 && fi < 42; i++) {
    const a = rr(0, Math.PI * 2);
    const r = rr(4.2, 10.0);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 2.5 && Math.abs(z) < 1.6) continue;
    dummy.position.set(x, rr(0.24, 0.46), z);
    const s = rr(0.7, 1.35);
    dummy.scale.setScalar(s);
    dummy.rotation.set(rr(0, 3), rr(0, 6), rr(0, 3));
    dummy.updateMatrix();
    flowers.setMatrixAt(fi, dummy.matrix);
    flowers.setColorAt(fi, new THREE.Color(pick(fCols)));
    fi++;
  }
  flowers.count = fi;
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  meadowGroup.add(flowers);
  seasonalRefs.flowers = flowers;

  // fallen log on the far side
  (function addFallenLog() {
    const a = 2.42, r = 9.15;
    const log = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 2.5, 7, 1), FOREST.bark);
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.2;
    body.castShadow = true; body.receiveShadow = true;
    log.add(body);
    const cut = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.025, 7, 1), FOREST.woodCut);
    cut.rotation.z = Math.PI / 2;
    cut.position.set(1.255, 0.2, 0);
    log.add(cut);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.72, 5, 1), FOREST.bark);
    branch.position.set(-0.35, 0.52, 0.12);
    branch.rotation.z = 0.52; branch.rotation.x = -0.4;
    branch.castShadow = true;
    log.add(branch);
    const moss = new THREE.Mesh(GEO.icoSmall, FOREST.bushes[0]);
    moss.position.set(0.35, 0.37, -0.05);
    moss.scale.set(0.8, 0.35, 0.55);
    moss.castShadow = true;
    log.add(moss);
    log.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    log.rotation.y = -a + 0.22;
    forestGroup.add(log);
  })();

  // ── small campfire + stump + mushrooms (primitive props in the clearing) ──
  const fireGroup = new THREE.Group();
  fireGroup.position.set(3.15, 0, 2.60);
  forestGroup.add(fireGroup);
  (function addCampfire() {
    // stone ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const s = rr(0.22, 0.34);
      const st = new THREE.Mesh(GEO.rock, pick(FOREST.rocks));
      st.position.set(Math.cos(a) * 0.52, s * 0.24, Math.sin(a) * 0.52);
      st.scale.set(s * 0.9, s * 0.62, s * 0.9);
      st.rotation.set(rr(0, 3), rr(0, 6.28), rr(0, 3));
      st.castShadow = true; st.receiveShadow = true;
      fireGroup.add(st);
    }
    // logs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.35;
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.68, 6, 1), FOREST.trunkDark);
      lg.position.set(Math.cos(a) * 0.11, 0.11, Math.sin(a) * 0.11);
      lg.rotation.z = Math.PI / 2 - 0.35;
      lg.rotation.y = a;
      lg.castShadow = true; lg.receiveShadow = true;
      fireGroup.add(lg);
    }
    // ember bed
    const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.06, 8, 1), FOREST.embers);
    embers.position.y = 0.045;
    fireGroup.add(embers);
    // flames: simple emissive cones
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xffb85a, emissive: 0xff8a2a, emissiveIntensity: 1.25, roughness: 0.6, flatShading: true,
    });
    const flameMat2 = new THREE.MeshStandardMaterial({
      color: 0xffd58a, emissive: 0xffb04a, emissiveIntensity: 1.65, roughness: 0.5, flatShading: true,
    });
    const flames = [];
    const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 6, 1), flameMat);
    f1.position.y = 0.36; flames.push(f1);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 5, 1), flameMat2);
    f2.position.set(0.1, 0.31, 0.05); flames.push(f2);
    const f3 = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.34, 5, 1), flameMat);
    f3.position.set(-0.12, 0.28, -0.06); flames.push(f3);
    flames.forEach((f) => { f.castShadow = false; fireGroup.add(f); });
    fireGroup.userData.flames = flames;

    const fireLight = new THREE.PointLight(0xff9b4a, 4.6, 5.0, 2.0);
    fireLight.position.set(0, 0.55, 0);
    fireGroup.add(fireLight);
    fireGroup.userData.light = fireLight;

    // glow sprite (soft radial canvas)
    const gc = document.createElement('canvas'); gc.width = gc.height = 128;
    const gg = gc.getContext('2d');
    const gr = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,180,90,0.55)');
    gr.addColorStop(0.45, 'rgba(255,150,60,0.22)');
    gr.addColorStop(1, 'rgba(255,140,50,0)');
    gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(gc); glowTex.colorSpace = THREE.SRGBColorSpace;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(2.2, 1.9, 1);
    glow.position.set(0, 0.55, 0);
    fireGroup.add(glow);
  })();

  // stump + mushrooms beside the fire
  (function addStumpAndShrooms() {
    // a little farther from the fire and to its right: the old spot was
    // almost directly in front of the flames (centre distance ≈0.99 m from
    // the fire, only ~7 cm outside the stone ring); now ≈1.35 m from the
    // fire centre (+0.55,-0.20 m), with the mushrooms moving along
    const sx = STUMP_POS.x, sz = STUMP_POS.z;
    const st = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.42, 7, 1), FOREST.bark);
    body.position.y = 0.21; body.castShadow = true; body.receiveShadow = true;
    st.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.045, 7, 1), FOREST.stumpTop);
    top.position.y = 0.435; top.castShadow = true; top.receiveShadow = true;
    st.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 4, 14), FOREST.bark);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.462;
    st.add(ring);
    st.position.set(sx, 0, sz);
    forestGroup.add(st);

    const caps = [0.12, 0.085, 0.1];
    [[4.77, 2.82, 0.16], [4.61, 2.68, 0.11], [4.95, 3.02, 0.13]].forEach(([mx, mz, sc], i) => {
      const sh = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 0.13, 5, 1), FOREST.mushroomStem);
      stem.position.y = 0.065; sh.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), FOREST.mushroomCap);
      cap.position.y = 0.125; cap.scale.set(1.0, 0.72, 1.0); cap.castShadow = true;
      sh.add(cap);
      const dot = new THREE.Mesh(GEO.flower, FOREST.mushroomStem);
      dot.position.set(0.035, 0.18, 0.02); dot.scale.set(0.36, 0.22, 0.36);
      sh.add(dot);
      sh.scale.setScalar(sc / 0.12);
      sh.position.set(mx, 0, mz);
      sh.rotation.y = rr(0, 6.28);
      forestGroup.add(sh);
    });
  })();
})();

/* floating warm dust motes (always present, very subtle) */
const motes = (function () {
  const N = 90;
  const pos = new Float32Array(N * 3);
  const phase = new Float32Array(N);
  const r3 = mulberry32(991);
  for (let i = 0; i < N; i++) {
    const a = r3() * Math.PI * 2, r = 1.5 + Math.sqrt(r3()) * 8.5;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.5 + r3() * 4.2;
    pos[i * 3 + 2] = Math.sin(a) * r;
    phase[i] = r3() * 6.28;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,236,190,0.95)'); gr.addColorStop(0.4, 'rgba(255,220,150,0.5)'); gr.addColorStop(1, 'rgba(255,210,130,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.PointsMaterial({
    map: tex, size: 0.075, transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true, color: 0xfff0cf,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, geo, base: pos.slice(), phase };
})();

/* ── Winter / New Year mode: snow, decorated tree, snowfall ───────────── */
const pineTiers = GEO.pineCones.map((g, i) => ({ r: g.parameters.radius, h: g.parameters.height, y: GEO.pineY[i] }));
const winter = createWinter({
  scene,
  forestGroup,
  groundMat,
  renderer,
  conifers: coniferTrees,
  deciduous: deciduousTrees,
  rocks: snowRocks,
  pineTiers,
});
// the little tree is part of the forest and a small navigation obstacle
if (winter && winter._treePos) {
  navObstacles.push({ x: winter._treePos.x, z: winter._treePos.z, r: 0.5, kind: 'tree' });
}
// Snowdrifts are solid for the navigation grid as well: hares, the goose and
// landing birds walk around them instead of being buried in the drifts.
if (winter && winter.driftObstacles) {
  winter.driftObstacles.forEach((o) => navObstacles.push({ x: o.x, z: o.z, r: o.r, kind: o.kind }));
}

const SEASON_CFG = {
  summer: {
    hemiSky: 0xe0ecf0, hemiGround: 0x62684e, hemiIntensity: 1.08,
    sunColor: 0xffd7a4, sunIntensity: 2.35,
    fillColor: 0xc9dfea, fillIntensity: 1.12,
    bounceColor: 0xffe1bb, bounceIntensity: 0.36,
    exposure: 1.02, fog: 0xefe5ce, fogNear: 22, fogFar: 105,
    theme: '#273a2d',
  },
  winter: {
    hemiSky: 0xd8e6ff, hemiGround: 0x8595a8, hemiIntensity: 0.92,
    sunColor: 0xffd2a6, sunIntensity: 1.82,
    fillColor: 0xb8d3ff, fillIntensity: 0.84,
    bounceColor: 0xffd8b6, bounceIntensity: 0.34,
    exposure: 1.06, fog: 0xd8dee3, fogNear: 15, fogFar: 82,
    theme: '#2f4a62',
  },
};

function applyForestSeason(isWinter) {
  for (const [key, val] of Object.entries(FOREST)) {
    const target = (isWinter && FOREST_WINTER[key] !== undefined) ? FOREST_WINTER[key] : FOREST_SUMMER[key];
    if (Array.isArray(val)) val.forEach((m, i) => m.color.setHex(target[i]));
    else val.color.setHex(target);
  }
  hillMats.forEach((m, i) => m.color.setHex(isWinter ? HILL_WINTER[i] : HILL_SUMMER[i]));
  // Deciduous trees are bare in winter: hide every leaf canopy and show the
  // instanced branch skeletons; in summer the leaves return and branches hide.
  deciduousLeaves.forEach((m) => { m.visible = !isWinter; });
  if (seasonalRefs.grass) seasonalRefs.grass.visible = !isWinter;
  if (seasonalRefs.flowers) seasonalRefs.flowers.visible = !isWinter;
  // warm dust motes belong to summer; winter shows falling snowflakes instead
  if (motes && motes.pts) motes.pts.visible = !isWinter;
}

function applySeasonLighting(isWinter) {
  const cfg = isWinter ? SEASON_CFG.winter : SEASON_CFG.summer;
  hemi.color.setHex(cfg.hemiSky);
  hemi.groundColor.setHex(cfg.hemiGround);
  hemi.intensity = cfg.hemiIntensity;
  sun.color.setHex(cfg.sunColor);
  sun.intensity = cfg.sunIntensity;
  fill.color.setHex(cfg.fillColor);
  fill.intensity = cfg.fillIntensity;
  warmBounce.color.setHex(cfg.bounceColor);
  warmBounce.intensity = cfg.bounceIntensity;
  renderer.toneMappingExposure = cfg.exposure;
  scene.fog.color.setHex(cfg.fog);
  scene.fog.near = cfg.fogNear;
  scene.fog.far = cfg.fogFar;
  if (themeMeta) themeMeta.setAttribute('content', cfg.theme);
}

/* ── Vehicle ──────────────────────────────────────────────────────────── */
const vehicleGroup = new THREE.Group();
vehicleGroup.name = 'VehicleSlot';
scene.add(vehicleGroup);

// soft contact shadow under the caravan (strengthens the sun shadow)
(function addContactShadow() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(256, 128, 8, 256, 128, 250);
  gr.addColorStop(0, 'rgba(24, 28, 18, 0.58)');
  gr.addColorStop(0.55, 'rgba(24, 28, 18, 0.34)');
  gr.addColorStop(1, 'rgba(24, 28, 18, 0)');
  g.fillStyle = gr;
  g.save(); g.translate(256, 128); g.scale(1, 0.56); g.translate(-256, -128);
  g.fillRect(0, 0, 512, 256); g.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.6),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(-0.05, 0.012, 0.05);
  m.renderOrder = 2;
  scene.add(m);
})();

const vehicles = new Map();
const loadingPromises = new Map();
const prefetchRuns = new Map();
const loader = new GLTFLoader();
let currentId = null;
let currentWrapper = null;
let currentModel = 'wolf';
let pendingLivery = null;
let switchAnimStart = 0;

function loadGLB(url, onProgress) {
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, (ev) => {
      if (ev && ev.total && onProgress) onProgress(ev.loaded / ev.total);
    }, reject);
  });
}

function prepareVehicle(livery, gltf, trailerModel = 'wolf') {
  const wrapper = new THREE.Group();
  wrapper.name = 'Vehicle_' + trailerModel + '_' + livery.id;
  const model = gltf.scene;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  // The livery GLBs carry paint albedos tuned for Blender's AgX studio;
  // lift/saturate them slightly so ACES + the forest sun keep the reference palette.
  const tune = (m) => {
    const n = m.name || '';
    const mul = (r, g, b) => {
      m.color.r = Math.min(1, m.color.r * r);
      m.color.g = Math.min(1, m.color.g * g);
      m.color.b = Math.min(1, m.color.b * b);
    };
    if (n.includes('_Ochre')) mul(1.42, 1.86, 5.0);
    else if (n.includes('_Peach')) mul(1.22, 1.38, 1.45);
    else if (n.includes('_Taupe')) mul(1.55, 1.62, 1.70);
    else if (n.includes('_Sand')) mul(1.28, 1.36, 1.60);
    else if (n.includes('_Lower')) {
      if (livery.id === '03_clay') mul(1.0, 1.24, 1.50);
      if (livery.id === '04_quiet') mul(1.32, 1.38, 1.50);
      if (livery.id === '05_sage') mul(1.08, 1.14, 1.30);
      if (livery.id === '07_slate') mul(1.40, 1.42, 1.52);
    } else if (livery.id === '04_quiet' && n === 'Body_Gelcoat') mul(1.12, 1.15, 1.22);
    else if (livery.id === '06_terracotta' && (n === 'Body_Gelcoat' || n === 'Body_DoorWhite')) mul(1.0, 1.03, 1.08);
    else if (livery.id === '07_slate' && (n === 'Body_Gelcoat' || n === 'Body_DoorWhite' || n === 'Body_PanelWhite')) mul(1.02, 1.08, 1.15);
    else if (livery.id === '08_bordeaux' && n === 'Body_Gelcoat') mul(0.98, 1.06, 1.02);
    // The new full-colour concepts call for genuinely dark cassette fabric
    // (forest / espresso / slate / graphite).  The exported cloth carries a
    // bright white sheen for the AgX studio; tame it here so the awning keeps
    // its intended deep tone under the forest sun.
    if ((livery.id === '05_sage' || livery.id === '06_terracotta' || livery.id === '07_slate' || livery.id === '08_bordeaux')
        && (n === 'Awning_Fabric' || n === 'Awning_Fabric_Dark') && 'sheen' in m) {
      m.sheen = 0.10;
      m.sheenRoughness = 0.85;
    }
  };
  const tuned = new Set();
  const boxParts = [];
  model.traverse((o) => {
    if (o.name && o.name.startsWith('GKA_Box')) boxParts.push(o);
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (!m) return;
      m.envMapIntensity = 0.62;
      if (!tuned.has(m)) { tuned.add(m); tune(m); }
      if (m.map) m.map.anisotropy = maxAniso;
      if (m.roughnessMap) m.roughnessMap.anisotropy = maxAniso;
      m.needsUpdate = true;
    });
  });
  wrapper.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  // Scene registration: keep the old wrapper-local coordinates after the rear
  // bike rack was removed.  The folded rack used to pull the bbox centre
  // 37.5 mm further back (legacy centres: WOLF 2.08693, GROSS 2.08677; without
  // the rack the centre becomes 2.12440).  Snow/decor layers, goats, fauna and
  // QA anchors are defined in that legacy frame, so anchor to the old centres
  // instead of re-centring on the shorter body; the camper also stays exactly
  // where it was in the scene.
  const anchorX = trailerModel === 'gross' ? 2.08677 : 2.08693;
  model.position.x -= anchorX;
  model.position.z -= c.z;
  model.position.y -= box.min.y;
  wrapper.userData.livery = livery;
  wrapper.userData.trailerModel = trailerModel;
  // GKA L500 drawbar box + its cradle: one visibility group, toggled from the UI.
  wrapper.userData.boxParts = boxParts;
  boxParts.forEach((o) => { o.visible = boxOn; });
  // winter-only snow on the camper surfaces (roof, awning, box lid, tail lights)
  const camperSnow = createCamperSnow(trailerModel);
  camperSnow.setSeason(winterOn);
  camperSnow.setBoxVisible(boxOn);
  wrapper.userData.camperSnow = camperSnow;
  wrapper.add(camperSnow.group);
  // winter-only New Year decorations on the camper (wreath, fairy lights, bows)
  const camperDecor = createCamperDecor();
  camperDecor.setSeason(winterOn);
  wrapper.userData.camperDecor = camperDecor;
  wrapper.add(camperDecor.group);
  return wrapper;
}

/* ── Livery UI ────────────────────────────────────────────────────────── */
function buildDock() {
  LIVERIES.forEach((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'livery-btn';
    b.dataset.id = l.id;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', 'false');
    b.title = l.name + ' — ' + l.sub;
    b.disabled = true;
    b.innerHTML =
      '<span class="livery-swatches" aria-hidden="true">' + l.dots.map((h) => `<i style="background:${h}"></i>`).join('') + '</span>' +
      `<span class="livery-name">${l.dock}<small>${l.dockSub}</small></span>` +
      '<span class="spinner" aria-hidden="true"></span>';
    b.addEventListener('click', () => selectLivery(l.id));
    liveryList.appendChild(b);
  });
}

function setBtnLoading(id, on) {
  const b = liveryList.querySelector(`[data-id="${id}"]`);
  if (!b) return;
  b.classList.toggle('loading', on);
  b.setAttribute('aria-busy', String(on));
}

// Loads one livery GLB on demand, deduplicating concurrent requests (click +
// background prefetch).  The cache key is "model:livery" so the same theme can
// exist as a WOLF and a GROSS body at the same time; each stays cached.
function ensureLivery(livery, model = currentModel) {
  const key = vehicleKey(model, livery.id);
  if (vehicles.has(key)) return Promise.resolve(vehicles.get(key));
  if (loadingPromises.has(key)) return loadingPromises.get(key);
  setBtnLoading(livery.id, true);
  const p = loadGLB(modelUrl(modelFile(livery, model)), null)
    .then((gltf) => {
      const wrapper = prepareVehicle(livery, gltf, model);
      vehicles.set(key, wrapper);
      if (model === 'wolf') {
        const b = liveryList.querySelector(`[data-id="${livery.id}"]`);
        if (b) b.dataset.loaded = 'true';
      }
      return wrapper;
    })
    .finally(() => {
      loadingPromises.delete(key);
      const still = [...loadingPromises.keys()].some((k) => k.endsWith(':' + livery.id));
      setBtnLoading(livery.id, still);
    });
  loadingPromises.set(key, p);
  return p;
}

function updateDock(id) {
  liveryList.querySelectorAll('.livery-btn').forEach((b) => {
    const on = b.dataset.id === id;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  // On narrow screens the dock is a horizontal scroller: keep the active
  // variant centred.
  const active = liveryList.querySelector(`[data-id="${id}"]`);
  if (active && liveryList.scrollWidth > liveryList.clientWidth + 4) {
    const lr = liveryList.getBoundingClientRect();
    const br = active.getBoundingClientRect();
    const max = liveryList.scrollWidth - liveryList.clientWidth;
    const target = Math.max(0, Math.min(max, liveryList.scrollLeft + (br.left - lr.left) - (lr.width - br.width) / 2));
    liveryList.scrollTo({ left: target, behavior: 'smooth' });
  }
}

function updateInfo(livery, animate = true) {
  // A new livery always brings the description card back (it can be hidden
  // by clicking it; it stays hidden until another livery is chosen).
  if (liveryInfo.hidden) liveryInfo.hidden = false;
  document.documentElement.dataset.info = 'shown';
  const apply = () => {
    $('infoIndex').textContent = livery.index;
    const badge = $('infoBadge');
    badge.textContent = livery.badge;
    badge.className = 'info-badge' + (livery.id === 'white' ? '' : ' accent');
    $('infoName').textContent = livery.name;
    $('infoSub').textContent = livery.sub;
    $('infoDesc').textContent = livery.desc;
    $('infoNote').textContent = livery.note;
    const pal = $('infoPalette');
    pal.innerHTML = livery.palette.map(([lab, hex]) =>
      `<span class="pal"><i style="background:${hex}"></i><b>${lab}</b><span>${hex}</span></span>`).join('');
  };
  if (!animate) { apply(); return; }
  liveryInfo.classList.add('switching');
  clearTimeout(updateInfo._t);
  updateInfo._t = setTimeout(() => { apply(); liveryInfo.classList.remove('switching'); }, 160);
}

function dismissLiveryInfo() {
  if (!liveryInfo || liveryInfo.hidden) return;
  liveryInfo.classList.remove('switching');
  liveryInfo.hidden = true;
  document.documentElement.dataset.info = 'hidden';
  if (document.activeElement === liveryInfo) liveryInfo.blur();
}
liveryInfo.addEventListener('click', dismissLiveryInfo);
liveryInfo.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  e.stopPropagation();
  dismissLiveryInfo();
});

async function selectLivery(id, opts = {}) {
  const livery = LIVERIES.find((l) => l.id === id);
  if (!livery) return;
  const model = MODELS[opts.model] ? opts.model : currentModel;
  const key = vehicleKey(model, id);
  pendingLivery = key;
  if (!vehicles.has(key)) {
    // A click on an unloaded variant starts (or joins) its download.  Only the
    // most recent click/model choice wins if the visitor changes their mind
    // while the GLB is still downloading.
    try {
      await ensureLivery(livery, model);
    } catch (err) {
      console.warn('Livery load failed:', model, id, err);
      if (pendingLivery === key) pendingLivery = null;
      return;
    }
    if (pendingLivery !== key) return;
  }
  pendingLivery = null;
  // Same model + same livery already on stage: nothing to swap (but keep the
  // model buttons/dataset in sync, e.g. when called from a deep link).
  if (model === currentModel && id === currentId && currentWrapper === vehicles.get(key)) {
    updateModelUI();
    return;
  }
  const wrapper = vehicles.get(key);
  if (!wrapper) return;
  if (currentWrapper && currentWrapper !== wrapper) vehicleGroup.remove(currentWrapper);
  currentWrapper = wrapper;
  vehicleGroup.add(wrapper);
  currentId = id;
  currentModel = model;
  switchAnimStart = performance.now();
  wrapper.scale.setScalar(0.965);
  updateModelUI();
  updateDock(id);
  // Apply the card text synchronously: the previous 160 ms delayed swap could
  // lag behind the model on slow software renderers (and looked like the
  // wrong livery name right after a click).  The visual fade is no longer
  // needed for correctness; switching feedback stays on the 3D pop/dock.
  updateInfo(livery, false);
  updateSceneCaption();
  if (!opts.initial) syncTrailerQuery();
}

// Trailer switch: WOLF <-> GROSS.  Keeps the selected livery theme; the GROSS
// GLB for that theme is loaded now, and choosing GROSS also starts warming all
// of its 15 variants (white + 14 themes) so every livery opens instantly.
function selectModel(model) {
  if (!MODELS[model]) return Promise.resolve(false);
  if (model === currentModel && currentWrapper) {
    updateModelUI();
    prefetchLiveries(model);
    return Promise.resolve(true);
  }
  return selectLivery(currentId || 'white', { model }).then(() => {
    if (currentModel !== model) return false;
    prefetchLiveries(model);
    return true;
  });
}

function syncTrailerQuery() {
  try {
    const u = new URL(window.location.href);
    if (currentModel === 'gross') u.searchParams.set('trailer', 'gross');
    else u.searchParams.delete('trailer');
    window.history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch (err) { /* file:// or restricted history: the switch still works */ }
}

/* ── Toggles & controls ───────────────────────────────────────────────── */
let forestOn = true;
let spinOn = true;
let boxOn = true;
let winterOn = true;
let loveOn = true; // «Love» is ON by default: green chip + red heart, hares mate
let fauna = null;
const boxToggle = $('boxToggle');

function updateSceneCaption() {
  let text;
  const camp = currentModel === 'gross' ? 'SHPITZ GROSS' : 'Camp';
  if (winterOn) text = forestOn ? `${camp} · зимняя поляна у леса` : `${camp} · снежная поляна`;
  else text = forestOn ? `${camp} · поляна в лесу` : `${camp} · открытая поляна`;
  sceneCaptionText.textContent = text;
}

function updateDocumentTitle() {
  const model = currentModel === 'gross' ? 'Shpitz GROSS' : 'Shpitz WOLF';
  const season = winterOn ? 'зимняя поляна' : 'летняя поляна';
  document.title = `${model} — 3D-модель кемпера PETSUN · ${season}`;
}

// Keeps the trailer buttons, <html data-trailer>, brand card and document
// title in sync with the model that is actually on stage.
function updateModelUI() {
  for (const b of [modelWolfBtn, modelGrossBtn]) {
    if (!b) continue;
    const on = b.dataset.model === currentModel;
    b.setAttribute('aria-pressed', String(on));
  }
  const m = MODELS[currentModel] || MODELS.wolf;
  document.documentElement.dataset.trailer = currentModel;
  document.documentElement.dataset.model = currentModel;
  // Brand overline stays model-specific: SHPITZ WOLF / PETSUN or SHPITZ GROSS / PETSUN.
  // The old one-line subtitle («только экстерьер · Camp» / «вертикальная передняя стенка · Camp»)
  // was removed from the card on request.
  if (brandOverline) brandOverline.textContent = m.brand + ' / PETSUN';
  document.querySelectorAll('.model-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.model === currentModel));
  });
  updateDocumentTitle();
}

function setForest(on) {
  forestOn = on;
  forestGroup.visible = on;
  forestToggle.setAttribute('aria-pressed', String(on));
  forestState.textContent = on ? 'включён' : 'выключен';
  updateSceneCaption();
  if (!on && fauna) fauna.clearHover();
}

function setWinter(on, opts = {}) {
  winterOn = !!on;
  const isWinter = winterOn;
  document.documentElement.dataset.season = isWinter ? 'winter' : 'summer';
  if (seasonWinterBtn) seasonWinterBtn.setAttribute('aria-pressed', String(isWinter));
  if (seasonSummerBtn) seasonSummerBtn.setAttribute('aria-pressed', String(!isWinter));
  if (winter) winter.setEnabled(isWinter);
  if (fauna) fauna.setWinter(isWinter);
  for (const wrapper of vehicles.values()) {
    if (wrapper.userData.camperSnow) wrapper.userData.camperSnow.setSeason(isWinter);
    if (wrapper.userData.camperDecor) wrapper.userData.camperDecor.setSeason(isWinter);
  }
  applyForestSeason(isWinter);
  applySeasonLighting(isWinter);
  updateSceneCaption();
  // festive description / title stays truthful for both seasons and models
  updateDocumentTitle();
  updateSceneCaption();
  return winterOn;
}

function setSpin(on) {
  spinOn = on;
  controls.autoRotate = on;
  spinToggle.setAttribute('aria-pressed', String(on));
}

function setBox(on) {
  boxOn = on;
  boxToggle.setAttribute('aria-pressed', String(on));
  document.documentElement.dataset.box = on ? 'on' : 'off';
  let total = 0, shown = 0;
  for (const wrapper of vehicles.values()) {
    const parts = wrapper.userData.boxParts || [];
    parts.forEach((o) => { o.visible = on; total += 1; if (o.visible) shown += 1; });
    if (wrapper.userData.camperSnow) wrapper.userData.camperSnow.setBoxVisible(on);
  }
  // The goat stands on the trunk lid: it hides together with the GKA box and
  // returns when the box does (the box toggle is its visibility switch).
  if (fauna) {
    fauna.setBoxVisible(on);
    if (!on) fauna.clearHover();
  }
  // tiny diagnostic hook for the automated checks (not used by the UI)
  document.documentElement.dataset.boxParts = String(total);
  document.documentElement.dataset.boxShown = String(shown);
}

function setLove(on) {
  loveOn = !!on;
  if (loveToggle) {
    loveToggle.setAttribute('aria-pressed', String(loveOn));
    loveToggle.setAttribute('aria-label', loveOn ? 'Love — зайцы занимаются любовью' : 'Love — зайцы не занимаются любовью');
    loveToggle.title = loveOn
      ? 'Love включён — зайцы занимаются любовью; нажмите, чтобы запретить'
      : 'Love выключен — зайцы не занимаются любовью; нажмите, чтобы включить';
  }
  document.documentElement.dataset.love = loveOn ? 'on' : 'off';
  if (fauna) fauna.setLove(loveOn);
  return loveOn;
}

forestToggle.addEventListener('click', () => setForest(!forestOn));
spinToggle.addEventListener('click', () => setSpin(!spinOn));
boxToggle.addEventListener('click', () => setBox(!boxOn));
if (loveToggle) loveToggle.addEventListener('click', () => setLove(!loveOn));
if (seasonWinterBtn) seasonWinterBtn.addEventListener('click', () => setWinter(true));
if (seasonSummerBtn) seasonSummerBtn.addEventListener('click', () => setWinter(false));
if (modelWolfBtn) modelWolfBtn.addEventListener('click', () => selectModel('wolf'));
if (modelGrossBtn) modelGrossBtn.addEventListener('click', () => selectModel('gross'));
document.querySelectorAll('.model-btn').forEach((b) => {
  b.setAttribute('aria-pressed', String(b.dataset.model === currentModel));
});
document.documentElement.dataset.trailer = currentModel;
document.documentElement.dataset.model = currentModel;
setBox(boxOn);
setWinter(true, { initial: true });

/* ── Interactive forest fauna ─────────────────────────────────────────── */
// Animal actions are intentionally silent in the UI: no toast/notification
// strip is rendered (goose chases, hops, bows and matings only animate, with
// the hover ring/tooltip).  Debug hooks in fauna.js still return messages.
let photoHold = false;
let qaFaunaT = 0;
// test/staging helper: freeze the simulation for slow software-rendered
// QA/preview screenshots.
function faunaPhotoHold(on) {
  photoHold = !!on;
  if (!photoHold) lastFrameT = clock.getElapsedTime();
}

function triggerFauna(kind, source = null) {
  if (!forestOn) setForest(true);
  if (!fauna) return null;
  return fauna.interact(kind, source);
}

fauna = createFauna({
  scene: forestGroup,
  camera,
  canvas,
  isActive: () => forestOn,
  onPick: (kind, source) => triggerFauna(kind, source),
  obstacles: navObstacles,
  tipEl: faunaTip,
  tipNameEl: faunaTipName,
});
fauna.setWinter(winterOn);
fauna.setBoxVisible(boxOn);
setLove(loveOn); // ON by default; syncs aria/dataset/fauna flag

// ── Calm ambient music (Web Audio, no files) ───────────────────────────────
// The music is enabled by default and AUTO-STARTS at page load: music.js calls
// wake() immediately (no click needed whenever the browser permits autoplay).
// If a browser blocks sound before any user activation, the same graph resumes
// on the first pointer/key gesture; the «Музыка» button or M / Ь toggles it.
let musicOn = true;
let music = null;
function setMusic(on, opts = {}) {
  musicOn = !!on;
  if (music) music.setEnabled(musicOn, !!opts.initial);
  if (musicToggle) {
    musicToggle.setAttribute('aria-pressed', String(musicOn));
    musicToggle.classList.toggle('is-off', !musicOn);
    musicToggle.title = musicOn
      ? 'Спокойная фоновая музыка включена — нажмите, чтобы выключить (M)'
      : 'Спокойная фоновая музыка выключена — нажмите, чтобы включить (M)';
  }
  document.documentElement.dataset.music = musicOn ? 'on' : 'off';
}
music = createAmbientMusic({
  onState: (state) => { document.documentElement.dataset.musicState = state; },
});
window.__music = music;
document.documentElement.dataset.music = 'on';
if (musicToggle) {
  musicToggle.addEventListener('click', () => setMusic(!musicOn));
  setMusic(true, { initial: true });
}

// tiny diagnostic hooks for automated checks (not used by the UI)
window.__fauna = {
  counts: { ...fauna.counts },
  screen: () => fauna.screenPositions(),
  active: () => fauna.animals.filter((a) => a.reactT > 0 || a.flyT > 0 || a.fleeT > 0 || a.pairT > 0).map((a) => a.id),
  birdsFlying: () => fauna.flying,
  goose: () => fauna.gooseInfo(),
  pairs: () => fauna.pairs(),
  setAuto: (on) => fauna.setAuto(on),
  navSafe: (x, z, pad) => fauna.navSafe(x, z, pad),
  routeTo: (sx, sz, tx, tz, pad) => fauna.routeTo(sx, sz, tx, tz, pad),
  gooseLoop: () => fauna.gooseLoop(),
  pickAt: (x, y) => fauna.pickAt(x, y),
  events: () => fauna.events(),
  hold: (on) => { faunaPhotoHold(on); return photoHold; },
  // deterministic software-only stepping while the page is frozen with hold(true)
  step: (dt = 1 / 60, n = 1) => {
    for (let i = 0; i < n; i++) { qaFaunaT += dt; fauna.update(qaFaunaT, dt); }
    return +qaFaunaT.toFixed(3);
  },
  hareDebug: () => fauna.hareDebug(),
  crowd: () => fauna.crowdDebug(),
  birdDebug: () => fauna.birdDebug(),
  goatDebug: () => fauna.goatDebug(),
  hedgehogDebug: () => fauna.hedgehogDebug(),
  birdFlushes: () => fauna.birdFlushes(),
  birdFlushInfo: () => fauna.birdFlushInfo(),
  placeAnimal: (id, x, z) => fauna.placeAnimal(id, x, z),
  setHareTarget: (id, x, z) => fauna.setHareTarget(id, x, z),
  view: () => ({
    cam: camera.position.toArray().map((n) => +n.toFixed(2)),
    target: controls.target.toArray().map((n) => +n.toFixed(2)),
    fov: camera.fov, max: controls.maxDistance, min: controls.minDistance,
    spinOn, autoRotate: controls.autoRotate,
    autoRotateSpeed: controls.autoRotateSpeed, rotateSpeed: controls.rotateSpeed,
    calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
    size: renderer.getSize(new THREE.Vector2()).toArray(),
  }),
  obstacles: () => navObstacles.map((o) => ({ x: +o.x.toFixed(2), z: +o.z.toFixed(2), r: +o.r.toFixed(2), kind: o.kind })),
  music: () => (window.__music ? window.__music.debug() : null),
  loveInfo: () => ({
    on: loveOn,
    pressed: loveToggle ? loveToggle.getAttribute('aria-pressed') : null,
    ariaLabel: loveToggle ? loveToggle.getAttribute('aria-label') : null,
    title: loveToggle ? loveToggle.title : null,
    dataset: document.documentElement.dataset.love,
    pairs: fauna.pairs(),
  }),
  // test/staging helper: finish the damped orbit immediately (no visual change in normal use)
  settleView: () => {
    const damp = controls.enableDamping;
    controls.enableDamping = false; controls.update(); controls.enableDamping = damp;
    return camera.position.toArray().map((n) => +n.toFixed(2));
  },
  // staging/test helper: jump to a known orbit (azimuth, polar angle, radius) around the home pivot
  setOrbit: (theta, phi, dist = 7.78, tx = 0, ty = 1.05, tz = 0) => {
    const damp = controls.enableDamping;
    controls.enableDamping = false;
    controls.update(); // drain any residual drag inertia
    controls.target.set(tx, ty, tz);
    camera.position.set(
      controls.target.x + dist * Math.sin(phi) * Math.sin(theta),
      controls.target.y + dist * Math.cos(phi),
      controls.target.z + dist * Math.sin(phi) * Math.cos(theta),
    );
    controls.update();
    controls.enableDamping = damp;
    camera.updateMatrixWorld();
    // staging helper paints immediately, so a frozen (hold) frame can be composed
    renderer.render(scene, camera);
    return camera.position.toArray().map((n) => +n.toFixed(2));
  },
  state: () => ({
    frame: frameCount,
    animals: fauna.animals.map((a) => ({
      id: a.id, kind: a.kind, reactT: +(a.reactT || 0).toFixed(2), flyT: +(a.flyT || 0).toFixed(2),
      fleeT: +(a.fleeT || 0).toFixed(2), pairT: +(a.pairT || 0).toFixed(2), pairRole: a.pairRole || null,
      mode: a.mode || null, target: a.target ? a.target.id : null, yaw: +(a.yaw || 0).toFixed(3),
      x: +a.x.toFixed(2), y: +a.group.position.y.toFixed(2), z: +a.z.toFixed(2),
      speed: +(a.roamSpeed || 0).toFixed(2), roam: !!a.roamTarget,
      roamStuck: +(a.roamStuck || 0).toFixed(2),
    })),
  }),
  interact: (kind) => {
    const r = triggerFauna(kind);
    return r ? r.message : null;
  },
};

/* ── Page-view counter + author/source links ──────────────────────────────
   Static site, so views are kept by the key-free public Abacus counter API
   (CORS-enabled, no account; https://abacus.jasoncameron.dev).  One hit per
   page load; switching liveries/seasons/box or opening the info card never
   increments it.  The public GitHub Pages host uses key `shpitz-wolf-3d`;
   localhost/file use `shpitz-wolf-3d-local` (or `?viewsKey=…` for QA) so
   previews/tests do not inflate the live counter.  The last successful value
   is cached in localStorage and shown if the service is unreachable.  No
   cookies, no identifiers — only the hit count is requested. */
const VIEWS_NAMESPACE = 'semonoffart';
const VIEWS_CACHE_PREFIX = 'shpitzWolfViews_v1:';
const viewCounterState = {
  state: 'loading', count: null, provider: null, key: null, local: false,
  error: null, updatedAt: null,
};
let viewCounterStarted = false;
window.__viewCounter = viewCounterState;

function viewsWord(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'просмотр';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'просмотра';
  return 'просмотров';
}
function viewsFormat(n) {
  try { return new Intl.NumberFormat('ru-RU').format(n); }
  catch (e) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
}
function readViewsCache(key) {
  try {
    const raw = localStorage.getItem(VIEWS_CACHE_PREFIX + key);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && Number.isFinite(v.count) && v.count >= 0 ? v : null;
  } catch (e) { return null; }
}
function writeViewsCache(key, entry) {
  try { localStorage.setItem(VIEWS_CACHE_PREFIX + key, JSON.stringify(entry)); } catch (e) { /* private mode */ }
}
async function fetchViewCount(url, timeoutMs = 6500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store', headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const n = Number(data && (data.value !== undefined ? data.value : data.count));
    if (!Number.isFinite(n) || n < 0) throw new Error('invalid count');
    return Math.floor(n);
  } finally {
    clearTimeout(timer);
  }
}
async function fetchViewCountWithRetry(url) {
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try { return await fetchViewCount(url, attempt === 0 ? 7000 : 9000); }
    catch (err) {
      lastErr = err;
      // 4xx (e.g. rate limit) will not fix itself in <1 s; network stalls might
      if (/HTTP 4\d\d/.test(String(err && err.message || ''))) break;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 700));
    }
  }
  throw lastErr;
}
// read-only helpers for QA (Russian plural forms + thousands formatting)
window.__viewsFormat = { count: viewsFormat, word: viewsWord };
async function initViewCounter() {
  if (viewCounterStarted) return;
  viewCounterStarted = true;
  const root = document.getElementById('viewCounter');
  const countEl = document.getElementById('viewCount');
  const wordEl = document.getElementById('viewWord');
  const local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[?::1\]?|0\.0\.0\.0)$/i.test(location.hostname);
  let key = local ? 'shpitz-wolf-3d-local' : 'shpitz-wolf-3d';
  if (local) {
    const qp = (new URLSearchParams(location.search).get('viewsKey') || '').replace(/[^a-z0-9-]/gi, '').slice(0, 48);
    if (qp) key = qp;
  }
  Object.assign(viewCounterState, { state: 'loading', count: null, provider: null, key, local, error: null, updatedAt: null });
  if (!root || !countEl || !wordEl) return;
  root.dataset.key = key;
  root.dataset.local = local ? 'true' : 'false';
  root.dataset.state = 'loading';
  root.setAttribute('aria-label', 'Счётчик просмотров загружается');
  const errors = [];
  let count = null;
  const provider = 'abacus';
  const hitUrl = `https://abacus.jasoncameron.dev/hit/${VIEWS_NAMESPACE}/${encodeURIComponent(key)}`;
  try { count = await fetchViewCountWithRetry(hitUrl); }
  catch (err) { errors.push(`${provider}: ${err && err.message ? err.message : String(err)}`); }
  let finalState = 'ready', note = '';
  if (count === null) {
    const cached = readViewsCache(key);
    if (cached) { count = cached.count; finalState = 'cached'; note = ' · последнее известное значение'; }
    else finalState = 'error';
  }
  Object.assign(viewCounterState, {
    state: finalState, count, provider,
    error: errors.length ? errors.join(' | ') : null, updatedAt: Date.now(),
  });
  if (finalState === 'error') {
    countEl.textContent = '—';
    wordEl.textContent = '';
    root.dataset.count = '';
    root.dataset.provider = '';
    root.title = 'Счётчик просмотров временно недоступен';
    root.setAttribute('aria-label', 'Счётчик просмотров временно недоступен');
  } else {
    const txt = viewsFormat(count), word = viewsWord(count);
    countEl.textContent = txt;
    wordEl.textContent = word;
    root.dataset.count = String(count);
    root.dataset.provider = provider || '';
    root.setAttribute('aria-label', `Просмотров страницы: ${txt} ${word}`);
    root.title = `Просмотров страницы: ${txt} ${word} — общий счётчик посещений${note}`;
    if (finalState === 'ready') {
      writeViewsCache(key, { count, provider, at: Date.now() });
      root.classList.add('is-updated');
      setTimeout(() => root.classList.remove('is-updated'), 900);
    }
  }
  root.dataset.state = finalState;
}

// Seasonal debug hooks (read-only diagnostics for automated checks; the UI
// controls the mode through the «Зима / Лето» switch or the S key).
window.__season = {
  isWinter: () => winterOn,
  isSummer: () => !winterOn,
  set: (winter) => setWinter(!!winter),
  toggle: () => setWinter(!winterOn),
  treeScreen: () => (winter ? winter.screenBounds(camera) : null),
  // project a world point to viewport pixels (read-only QA/diagnostic helper)
  project: (x, y, z) => {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return [Math.round((v.x * 0.5 + 0.5) * window.innerWidth), Math.round((-0.5 * v.y + 0.5) * window.innerHeight)];
  },
  camperSnow: () => {
    const w = currentWrapper;
    const cs = w && w.userData.camperSnow;
    return cs ? { livery: w.userData.livery ? w.userData.livery.id : null, ...cs.debug() } : null;
  },
  camperDecor: () => {
    const w = currentWrapper;
    const cd = w && w.userData.camperDecor;
    return cd ? { livery: w.userData.livery ? w.userData.livery.id : null, ...cd.debug() } : null;
  },
  stump: () => ({
    x: STUMP_POS.x, z: STUMP_POS.z,
    fireDistance: +Math.hypot(STUMP_POS.x - 3.15, STUMP_POS.z - 2.60).toFixed(2),
    snow: winter && winter._snow && winter._snow.stumpSnow
      ? { x: +winter._snow.stumpSnow.position.x.toFixed(2), z: +winter._snow.stumpSnow.position.z.toFixed(2) }
      : null,
    mushrooms: [[4.77, 2.82], [4.61, 2.68], [4.95, 3.02]],
  }),
  info: () => ({
    season: winterOn ? 'winter' : 'summer',
    isWinter: winterOn,
    isSummer: !winterOn,
    defaultWinter: true,
    caption: sceneCaptionText.textContent,
    title: document.title,
    theme: themeMeta ? themeMeta.getAttribute('content') : null,
    toggle: {
      winterPressed: seasonWinterBtn ? seasonWinterBtn.getAttribute('aria-pressed') : null,
      summerPressed: seasonSummerBtn ? seasonSummerBtn.getAttribute('aria-pressed') : null,
    },
    lighting: {
      exposure: +renderer.toneMappingExposure.toFixed(2),
      sun: +sun.intensity.toFixed(2),
      hemi: +hemi.intensity.toFixed(2),
      fog: '#' + scene.fog.color.getHexString(),
      fogNear: scene.fog.near, fogFar: scene.fog.far,
    },
    groundMap: winter ? winter.debug().snow.ground : 'none',
    forest: {
      grassVisible: !!(seasonalRefs.grass && seasonalRefs.grass.visible),
      flowersVisible: !!(seasonalRefs.flowers && seasonalRefs.flowers.visible),
      motesVisible: !!(motes && motes.pts && motes.pts.visible),
      pineColor: '#' + FOREST.pines[0].color.getHexString(),
      bushColor: '#' + FOREST.bushes[0].color.getHexString(),
      rockColor: '#' + FOREST.rocks[0].color.getHexString(),
      hillColor: '#' + hillMats[0].color.getHexString(),
      deciduousLeavesTotal: deciduousLeaves.length,
      deciduousLeavesVisible: deciduousLeaves.filter((m) => m.visible).length,
      bareBranches: winter ? winter.debug().bare : null,
    },
    winterMode: winter ? winter.debug() : null,
    hares: fauna ? fauna.harePalette() : null,
    camperSnow: (() => {
      const w = currentWrapper;
      const cs = w && w.userData.camperSnow;
      return cs ? { livery: w.userData.livery ? w.userData.livery.id : null, ...cs.debug() } : null;
    })(),
    camperDecor: (() => {
      const w = currentWrapper;
      const cd = w && w.userData.camperDecor;
      return cd ? { livery: w.userData.livery ? w.userData.livery.id : null, ...cd.debug() } : null;
    })(),
    stump: {
      x: STUMP_POS.x, z: STUMP_POS.z,
      fireDistance: +Math.hypot(STUMP_POS.x - 3.15, STUMP_POS.z - 2.60).toFixed(2),
      snow: winter && winter._snow && winter._snow.stumpSnow
        ? { x: +winter._snow.stumpSnow.position.x.toFixed(2), z: +winter._snow.stumpSnow.position.z.toFixed(2) }
        : null,
      mushrooms: [[4.77, 2.82], [4.61, 2.68], [4.95, 3.02]],
    },
    views: { ...viewCounterState },
  }),
};
window.__winter = winter;

resetView.addEventListener('click', () => {
  userInteracted = false;
  setHomeCamera();
});

// Manual orbiting/zooming must NOT switch off the automatic «Вращение»:
// only its toggle (button, or Space on the switch) changes spinOn/autoRotate.
// We only remember that the visitor has taken over the camera, so a window
// resize keeps their view instead of snapping back to the home framing.
let userInteracted = false;
const noteManualCamera = () => { userInteracted = true; };
canvas.addEventListener('pointerdown', noteManualCamera, { passive: true });
canvas.addEventListener('wheel', noteManualCamera, { passive: true });
canvas.addEventListener('touchstart', noteManualCamera, { passive: true });

window.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  const k = (e.key || '').toLowerCase();
  if (k === 'f' || k === 'ф') { e.preventDefault(); setForest(!forestOn); }
  if (!e.ctrlKey && !e.metaKey && !e.altKey && (k === 's' || k === 'ы')) { e.preventDefault(); setWinter(!winterOn); }
  if (k === 'b' || k === 'и') { e.preventDefault(); setBox(!boxOn); }
  if (k === 'g' || k === 'п') { e.preventDefault(); selectModel(currentModel === 'wolf' ? 'gross' : 'wolf'); }
  if (k === 'm' || k === 'ь') { e.preventDefault(); setMusic(!musicOn); }
  if (k === 'r' || k === 'к') { e.preventDefault(); userInteracted = false; setHomeCamera(); }
  if (e.code === 'Space' && tag !== 'BUTTON') { e.preventDefault(); setSpin(!spinOn); }
});

// keyboard left/right in the tablist
liveryList.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const btns = Array.from(liveryList.querySelectorAll('.livery-btn:not(:disabled)'));
  const i = btns.findIndex((b) => b.dataset.id === currentId);
  if (i < 0) return;
  e.preventDefault();
  const n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
  n.focus();
  selectLivery(n.dataset.id);
});

/* ── Resize ───────────────────────────────────────────────────────────── */
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  if (!userInteracted) setHomeCamera();
  else updateHorizonCss(camera.fov);
}
window.addEventListener('resize', resize);

/* ── Animation loop ───────────────────────────────────────────────────── */
const clock = new THREE.Clock();
const fireGroup = forestGroup.children.find((c) => c.userData && c.userData.flames);
const dummyColor = new THREE.Color();
let lastFrameT = 0;
let frameCount = 0;

function animate() {
  requestAnimationFrame(animate);
  if (photoHold) return;
  frameCount += 1;
  const t = clock.getElapsedTime();
  // keep reaction timers real-time even on slow GPUs / software renderers;
  // the upper clamp only guards against a long tab-switch pause.
  const dt = Math.min(0.75, Math.max(0.001, t - lastFrameT));
  lastFrameT = t;
  const now = performance.now();

  // Pass dt so OrbitControls' automatic orbit advances at a stable angular
  // rate (autoRotateSpeed = 0.48 here) regardless of display refresh / GPU fps.
  controls.update(dt);

  // livery switch pop
  if (currentWrapper && switchAnimStart) {
    const k = Math.min(1, (now - switchAnimStart) / 340);
    const ease = 1 - Math.pow(1 - k, 3);
    const s = 0.965 + 0.035 * ease;
    currentWrapper.scale.setScalar(s);
    if (k >= 1) switchAnimStart = 0;
  }

  // campfire flicker
  if (fireGroup && fireGroup.userData.flames) {
    const fl = fireGroup.userData.flames;
    fl.forEach((f, i) => {
      const sp = 5.2 + i * 1.4;
      f.scale.y = 0.86 + 0.18 * Math.sin(t * sp + i * 1.8) + 0.07 * Math.sin(t * sp * 2.3 + i);
      f.scale.x = f.scale.z = 0.92 + 0.08 * Math.sin(t * sp * 0.8 + i * 2.1);
      f.rotation.y = t * 0.5 + i;
    });
    const L = fireGroup.userData.light;
    if (L) L.intensity = 4.6 + 0.75 * Math.sin(t * 7.3) + 0.35 * Math.sin(t * 13.1 + 1.2);
  }

  // slow drifting dust motes
  if (motes) {
    const p = motes.geo.attributes.position.array;
    for (let i = 0; i < p.length / 3; i++) {
      const ph = motes.phase[i];
      p[i * 3] = motes.base[i * 3] + Math.sin(t * 0.17 + ph) * 0.42;
      p[i * 3 + 1] = motes.base[i * 3 + 1] + Math.sin(t * 0.31 + ph * 1.7) * 0.22;
      p[i * 3 + 2] = motes.base[i * 3 + 2] + Math.cos(t * 0.14 + ph) * 0.36;
    }
    motes.geo.attributes.position.needsUpdate = true;
  }

  // forest fauna: idle grazing / trotting / hopping, reactions to clicks
  if (fauna) fauna.update(t, dt);
  if (winter) winter.update(t, dt, fauna ? fauna.animals : null, forestOn);
  if (currentWrapper && currentWrapper.userData.camperDecor) currentWrapper.userData.camperDecor.update(t);

  renderer.render(scene, camera);
}

/* ── Boot ─────────────────────────────────────────────────────────────── */
// Progressive loading: the white factory model is all that is needed for the
// first frame.  WOLF's remaining liveries are warmed after the curtain lifts.
// Choosing GROSS explicitly starts the same kind of background queue for ALL
// 15 GROSS variants (gross_white + 14 gross_livery_*), so its оформление is
// preloaded in advance instead of waiting for each livery button click.  A
// visitor who never opens GROSS still downloads none of the second model.
function prefetchLiveries(model = 'wolf') {
  if (!MODELS[model]) return Promise.resolve();
  if (prefetchRuns.has(model)) return prefetchRuns.get(model);
  let interrupted = false;
  const run = (async () => {
    // WOLF white is the boot model; GROSS white is only fetched once GROSS is
    // chosen, so its queue includes LIVERIES[0] too.
    const list = model === 'gross' ? LIVERIES : LIVERIES.slice(1);
    for (const l of list) {
      if (currentModel !== model) { interrupted = true; break; }
      const key = vehicleKey(model, l.id);
      if (vehicles.has(key)) continue;
      try {
        await ensureLivery(l, model);
      } catch (err) {
        console.warn('Livery prefetch failed:', model, l.id, err);
      }
      if (currentModel !== model) { interrupted = true; break; }
      await new Promise((r) => setTimeout(r, 90));
    }
  })().finally(() => {
    prefetchRuns.delete(model);
    // If the visitor switched away and back while the last GLB was in flight,
    // resume the queue (already cached variants are skipped).
    if (interrupted && currentModel === model) setTimeout(() => prefetchLiveries(model), 0);
  });
  prefetchRuns.set(model, run);
  return run;
}

async function boot() {
  buildDock();
  animate();

  if (!window.WebGLRenderingContext) { showFatal('WebGL недоступен в этом браузере.'); return; }

  try {
    setLoader(4, 'Собираем лес и поляну…');
    await new Promise((r) => setTimeout(r, 40));

    // the factory-white WOLF model is first; it becomes interactive as soon as it is parsed
    const white = LIVERIES[0];
    const gltfWhite = await loadGLB(modelUrl(white.file), (p) => setLoader(6 + p * 70, 'Загружаем заводской белый WOLF…'));
    vehicles.set(vehicleKey('wolf', white.id), prepareVehicle(white, gltfWhite, 'wolf'));
    const whiteBtn = liveryList.querySelector(`[data-id="${white.id}"]`);
    if (whiteBtn) whiteBtn.dataset.loaded = 'true';
    await selectLivery(white.id, { initial: true, model: 'wolf' });
    // all variants are now selectable; missing ones load on demand (or prefetch)
    liveryList.querySelectorAll('.livery-btn').forEach((b) => { b.disabled = false; });
    // Deep link / QA: ?trailer=gross opens the second body straight away,
    // keeping the same livery theme logic (the GROSS white GLB is fetched now).
    const wantedTrailer = (() => {
      try { return new URLSearchParams(window.location.search).get('trailer'); } catch (err) { return null; }
    })();
    if (wantedTrailer === 'gross') {
      setLoader(80, 'Загружаем заводской белый GROSS…');
      await selectModel('gross');
    }
    updateModelUI();
    updateSceneCaption();
    setLoader(100, 'Готово — заходите на поляну');

    // warm up one frame, then lift the curtain
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 260));
    loaderEl.classList.add('hidden');
    loaderEl.setAttribute('aria-hidden', 'true');
    setTimeout(() => { loaderEl.style.display = 'none'; }, 800);
    // Warm the remaining WOLF variants shortly after the model is on screen.
    // (For ?trailer=gross, selectModel('gross') above already started the
    // GROSS preload queue; switching models later starts that model's queue.)
    setTimeout(() => { if (currentModel === 'wolf') prefetchLiveries('wolf'); }, 650);

    // keyboard users: focus the active livery tab once the scene is live
    const active = liveryList.querySelector('[aria-selected="true"]');
    if (active) active.tabIndex = 0;
  } catch (err) {
    console.error('Boot failed:', err);
    showFatal('Не удалось загрузить 3D-модель.');
  }
}

/* ── Trailer diagnostics (read-only QA hooks + programmatic switch) ───── */
window.__trailer = {
  models: MODELS,
  current: () => currentModel,
  livery: () => currentId,
  set: (model) => selectModel(model),
  select: (model, id) => selectLivery(id, { model }),
  cached: () => Array.from(vehicles.keys()),
  loaded: (model = currentModel) => LIVERIES.filter((l) => vehicles.has(vehicleKey(model, l.id))).map((l) => l.id),
  prefetching: (model = currentModel) => prefetchRuns.has(model),
  files: (model = currentModel) => Object.fromEntries(LIVERIES.map((l) => [l.id, modelUrl(modelFile(l, model))])),
  // Wrapper-local bounding boxes of named GLB parts (QA: geometry of both
  // bodies, hatch presence, window positions, GROSS emboss).
  meshBoxes: (prefixes, exact = false) => {
    const w = currentWrapper;
    if (!w) return {};
    w.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(w.matrixWorld).invert();
    const acc = {};
    w.traverse((o) => {
      if (!o.isMesh || !o.name) return;
      const hit = prefixes.some((p) => exact ? o.name === p : o.name.startsWith(p));
      if (!hit) return;
      const b = new THREE.Box3().setFromObject(o).applyMatrix4(inv);
      const key = prefixes.find((p) => exact ? o.name === p : o.name.startsWith(p));
      const cur = acc[key] || (acc[key] = { count: 0, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
      cur.count += 1;
      for (let i = 0; i < 3; i += 1) {
        cur.min[i] = Math.min(cur.min[i], b.min.getComponent(i));
        cur.max[i] = Math.max(cur.max[i], b.max.getComponent(i));
      }
    });
    const r = (n) => +n.toFixed(4);
    for (const k of Object.keys(acc)) {
      const a = acc[k];
      a.min = a.min.map(r); a.max = a.max.map(r);
      a.size = a.max.map((v, i) => +(v - a.min[i]).toFixed(4));
      a.center = a.max.map((v, i) => +((v + a.min[i]) / 2).toFixed(4));
    }
    return acc;
  },
  // Materials of named GLB meshes after runtime tuning, grouped per prefix
  // (QA: fixed materials, plus alpha-blend/transparency state of the clear
  // front lamp and reflector plastics).
  materialInfo: (prefixes, exact = false) => {
    const w = currentWrapper;
    if (!w) return {};
    const acc = {};
    w.traverse((o) => {
      if (!o.isMesh || !o.name) return;
      const key = prefixes.find((p) => exact ? o.name === p : o.name.startsWith(p));
      if (!key) return;
      const mats = (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean).map((m) => ({
        name: m.name || '',
        color: [m.color.r, m.color.g, m.color.b].map((v) => +v.toFixed(5)),
        roughness: typeof m.roughness === 'number' ? +m.roughness.toFixed(3) : null,
        metalness: typeof m.metalness === 'number' ? +m.metalness.toFixed(3) : null,
        opacity: typeof m.opacity === 'number' ? +m.opacity.toFixed(4) : null,
        transparent: !!m.transparent,
        transmission: typeof m.transmission === 'number' ? +m.transmission.toFixed(4) : null,
        emissive: m.emissive ? [m.emissive.r, m.emissive.g, m.emissive.b].map((v) => +v.toFixed(5)) : null,
        emissiveIntensity: typeof m.emissiveIntensity === 'number' ? +m.emissiveIntensity.toFixed(4) : null,
      }));
      if (!acc[key]) acc[key] = [];
      acc[key].push({ name: o.name, materials: mats });
    });
    return acc;
  },
  // Forward x(z) of the shell skin: max local x of Body_Shell vertices in a
  // thin z (height) band.  A vertical GROSS front wall gives one constant x
  // for z=0.70..2.20, while the WOLF nose moves forward by ~0.4 m.
  shellProfile: (zs = [0.40, 0.55, 0.70, 1.00, 1.40, 1.80, 2.00, 2.15, 2.25, 2.35, 2.42]) => {
    const w = currentWrapper;
    if (!w) return null;
    w.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(w.matrixWorld).invert();
    const v = new THREE.Vector3();
    let shell = null;
    w.traverse((o) => { if (o.isMesh && o.name === 'Body_Shell') shell = o; });
    if (!shell) return null;
    const pts = [];
    shell.traverse((o) => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        pts.push([v.x, v.y, v.z]); // local x = length, y = up, z = across
      }
    });
    const band = 0.035;
    return zs.map((z) => {
      let mx = -Infinity, mn = Infinity;
      for (const [x, y] of pts) {
        if (Math.abs(y - z) <= band) { if (x > mx) mx = x; if (x < mn) mn = x; }
      }
      return { z, front: +mx.toFixed(4), rear: +mn.toFixed(4) };
    });
  },
  info: () => {
    const w = currentWrapper;
    let bbox = null;
    if (w) {
      w.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(w);
      const r = (n) => +n.toFixed(3);
      bbox = { min: [r(b.min.x), r(b.min.y), r(b.min.z)], max: [r(b.max.x), r(b.max.y), r(b.max.z)] };
    }
    const cs = w && w.userData.camperSnow;
    return {
      model: currentModel, livery: currentId,
      wrapperName: w ? w.name : null,
      wrapperModel: w ? w.userData.trailerModel : null,
      loadedCurrentModel: LIVERIES.filter((l) => vehicles.has(vehicleKey(currentModel, l.id))).map((l) => l.id),
      cached: Array.from(vehicles.keys()),
      pending: pendingLivery,
      bbox,
      winter: winterOn, forest: forestOn, box: boxOn,
      snowModel: cs ? cs.debug().model : null,
      ui: {
        wolfPressed: modelWolfBtn ? modelWolfBtn.getAttribute('aria-pressed') : null,
        grossPressed: modelGrossBtn ? modelGrossBtn.getAttribute('aria-pressed') : null,
        overline: brandOverline ? brandOverline.textContent : null,
        activeDock: liveryList.querySelector('.livery-btn[aria-selected="true"]')?.dataset.id || null,
        infoName: $('infoName') ? $('infoName').textContent : null,
        caption: sceneCaptionText ? sceneCaptionText.textContent : null,
        title: document.title,
        dsTrailer: document.documentElement.dataset.trailer || null,
      },
    };
  },
};

initViewCounter();
boot();
