const CACHE_NAME = 'dynamo-bolometer-v2';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './assets/icon.svg',
  './js/main.js',
  './js/config/GameConfig.js',
  './js/systems/Renderer.js',
  './js/systems/GameState.js',
  './js/systems/InputManager.js',
  './js/systems/Environment.js',
  './js/systems/EnvironmentLighting.js',
  './js/systems/PhysicsSystem.js',
  './js/systems/CollisionSystem.js',
  './js/systems/SpotlightSystem.js',
  './js/systems/BolometerDriveSystem.js',
  './js/systems/ThermalSourceManager.js',
  './js/systems/ThermalDetectionSystem.js',
  './js/systems/ThermalScanningSystem.js',
  './js/systems/ThermalMappingSystem.js',
  './js/systems/GameHUD.js',
  './js/systems/LevelManager.js',
  './js/systems/LevelEnvironmentManager.js',
  './js/systems/TorqueSystem.js',
  './js/systems/HazardSystem.js',
  './js/systems/EffectsSystem.js',
  './js/systems/AudioSystem.js',
  './js/systems/SaveSystem.js',
  './js/systems/ProgressionSystem.js',
  './js/systems/TutorialManager.js',
  './js/systems/UIManager.js',
  './js/entities/Technician.js',
  './js/entities/Flywheel.js',
  './js/entities/Bolometer.js',
  './js/entities/ThermalSource.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

