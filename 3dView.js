import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

class TerrainViewer {
  constructor() {
    this.container = document.getElementById('threeDView');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 800 / 600, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(800, 600);
    this.container.appendChild(this.renderer.domElement);

    // Initialize both control types
    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.enableDamping = true;
    this.orbitControls.dampingFactor = 0.05;

    this.fpControls = new PointerLockControls(this.camera, this.renderer.domElement);
    
    // Movement state
    this.moveForward = false;
    this.moveBackward = false;
    this.moveLeft = false;
    this.moveRight = false;
    this.sprint = false;
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.prevTime = performance.now();
    this.isFirstPerson = false;
    this.canJump = false;
    this.isSelectingSpawn = false;
    this.spawnPoint = null;

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.spawnPointPreview = null;
    this.setupSpawnPointPreview();

    // Add spawn point selection message
    this.spawnMessage = document.createElement('div');
    this.spawnMessage.className = 'spawn-message';
    this.spawnMessage.textContent = 'Click anywhere on the terrain to set spawn point';
    this.spawnMessage.style.display = 'none';
    this.container.appendChild(this.spawnMessage);

    this.setupLights();
    this.setupCamera();
    this.setupControlsEvents();
  }

  setupLights() {
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(1, 1, 1);
    this.scene.add(directionalLight);
  }

  setupCamera() {
    this.camera.position.set(0, 50, 100);
    this.orbitControls.target.set(0, 0, 0);
  }

  setupSpawnPointPreview() {
    // Create a visual indicator for spawn point
    const geometry = new THREE.CylinderGeometry(0.5, 0, 2, 8);
    const material = new THREE.MeshBasicMaterial({ 
      color: 0x00ff00,
      transparent: true,
      opacity: 0.7 
    });
    this.spawnPointPreview = new THREE.Mesh(geometry, material);
    this.spawnPointPreview.visible = false;
    this.scene.add(this.spawnPointPreview);
  }

  setupControlsEvents() {
    // Add event listener for first person toggle
    const fpToggleBtn = document.getElementById('fpToggleBtn');
    fpToggleBtn.addEventListener('click', () => this.toggleFirstPerson());

    // Keyboard controls
    const onKeyDown = (event) => {
      if (!this.isFirstPerson) return;
      
      switch (event.code) {
        case 'ArrowUp':
        case 'KeyW':
          this.moveForward = true;
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.moveBackward = true;
          break;
        case 'ArrowLeft':
        case 'KeyA':
          this.moveLeft = true;
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.moveRight = true;
          break;
        case 'ShiftLeft':
          this.sprint = true;
          break;
        case 'Space':
          if (this.canJump) {
            this.velocity.y = 20;
          }
          break;
      }
    };

    const onKeyUp = (event) => {
      if (!this.isFirstPerson) return;
      
      switch (event.code) {
        case 'ArrowUp':
        case 'KeyW':
          this.moveForward = false;
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.moveBackward = false;
          break;
        case 'ArrowLeft':
        case 'KeyA':
          this.moveLeft = false;
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.moveRight = false;
          break;
        case 'ShiftLeft':
          this.sprint = false;
          break;
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    // Lock/unlock mouse on click
    this.renderer.domElement.addEventListener('mousemove', (event) => {
      if (this.isFirstPerson || !this.isSelectingSpawn) return;
      
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      
      this.updateSpawnPointPreview();
    });

    // Add click handler for spawn point selection
    this.renderer.domElement.addEventListener('click', (event) => {
      if (this.isFirstPerson) {
        this.fpControls.lock();
        return;
      }

      if (this.isSelectingSpawn) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        
        const spawnPoint = this.getTerrainIntersectionPoint();
        if (spawnPoint) {
          this.spawnPoint = spawnPoint.clone();
          this.spawnPoint.y += 2; // Offset above ground
          this.isSelectingSpawn = false;
          this.spawnPointPreview.visible = false;
          this.spawnMessage.style.display = 'none';
          this.enterFirstPerson();
        }
      }
    });
  }

  updateSpawnPointPreview() {
    if (!this.isSelectingSpawn) return;

    const intersectionPoint = this.getTerrainIntersectionPoint();
    if (intersectionPoint) {
      this.spawnPointPreview.position.copy(intersectionPoint);
      this.spawnPointPreview.position.y += 1;
      this.spawnPointPreview.visible = true;
    } else {
      this.spawnPointPreview.visible = false;
    }
  }

  getTerrainIntersectionPoint() {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObject(this.terrain);
    
    if (intersects.length > 0) {
      return intersects[0].point;
    }
    return null;
  }

  toggleFirstPerson() {
    if (!this.isFirstPerson) {
      // Start spawn point selection
      this.isSelectingSpawn = true;
      this.spawnMessage.style.display = 'block';
      document.getElementById('fpToggleBtn').textContent = 'Cancel Spawn Selection';
    } else {
      // Exit first person
      this.exitFirstPerson();
    }
    
    this.isFirstPerson = !this.isFirstPerson;
  }

  enterFirstPerson() {
    this.orbitControls.enabled = false;
    document.getElementById('fpToggleBtn').textContent = 'Exit First Person';
    
    // Position camera at selected spawn point
    this.camera.position.copy(this.spawnPoint);
    this.camera.lookAt(new THREE.Vector3(
      this.spawnPoint.x + 1,
      this.spawnPoint.y,
      this.spawnPoint.z
    ));

    this.isFirstPerson = true;
  }

  exitFirstPerson() {
    this.fpControls.unlock();
    this.orbitControls.enabled = true;
    document.getElementById('fpToggleBtn').textContent = 'Enter First Person';
    this.spawnPointPreview.visible = false;
    this.spawnMessage.style.display = 'none';
    this.isSelectingSpawn = false;
    this.setupCamera(); // Reset camera to default position
  }

  updateFirstPersonMovement() {
    if (!this.isFirstPerson) return;

    const time = performance.now();
    const delta = (time - this.prevTime) / 1000;

    this.velocity.x -= this.velocity.x * 10.0 * delta;
    this.velocity.z -= this.velocity.z * 10.0 * delta;
    this.velocity.y -= 9.8 * 10.0 * delta; // Add gravity

    this.direction.z = Number(this.moveForward) - Number(this.moveBackward);
    this.direction.x = Number(this.moveRight) - Number(this.moveLeft);
    this.direction.normalize();

    const speedMultiplier = this.sprint ? 50 : 25;

    if (this.moveForward || this.moveBackward) {
      this.velocity.z -= this.direction.z * speedMultiplier * delta;
    }
    if (this.moveLeft || this.moveRight) {
      this.velocity.x -= this.direction.x * speedMultiplier * delta;
    }

    // Update position
    this.fpControls.moveRight(-this.velocity.x * delta);
    this.fpControls.moveForward(-this.velocity.z * delta);
    
    // Handle vertical movement and collision
    if (this.terrain) {
      const currentPos = this.camera.position.clone();
      currentPos.y += this.velocity.y * delta;

      // Get height at current position
      const raycaster = new THREE.Raycaster();
      raycaster.ray.direction.set(0, -1, 0);
      raycaster.ray.origin.copy(currentPos);
      
      const intersects = raycaster.intersectObject(this.terrain);
      
      if (intersects.length > 0) {
        const terrainY = intersects[0].point.y;
        if (currentPos.y < terrainY + 2) { // Keep camera 2 units above terrain
          currentPos.y = terrainY + 2;
          this.velocity.y = 0;
          this.canJump = true;
        } else {
          this.canJump = false;
        }
      }
      
      this.camera.position.copy(currentPos);
    }

    this.prevTime = time;
  }

  createTerrain(heightMap, width, height) {
    if (this.terrain) {
      this.scene.remove(this.terrain);
    }

    const geometry = new THREE.PlaneGeometry(100, 75, width - 1, height - 1);
    
    // Apply height displacement
    const vertices = geometry.attributes.position.array;
    for (let i = 0; i < vertices.length; i += 3) {
      const x = Math.floor((i / 3) % width);
      const y = Math.floor((i / 3) / width);
      const heightValue = heightMap[y * width + x];
      vertices[i + 2] = heightValue * 20;
    }
    geometry.computeVertexNormals();

    const canvas = document.getElementById('terrainCanvas');
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    const material = new THREE.MeshStandardMaterial({
      map: texture,
      displacementMap: texture,
      displacementScale: 0,
      roughness: 0.8,
      metalness: 0.2
    });

    this.terrain = new THREE.Mesh(geometry, material);
    this.terrain.rotation.x = -Math.PI / 2;
    this.scene.add(this.terrain);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    
    if (this.isFirstPerson) {
      this.updateFirstPersonMovement();
    } else {
      this.orbitControls.update();
    }
    
    this.renderer.render(this.scene, this.camera);
  }
}

const viewer = new TerrainViewer();
viewer.animate();

// Handle view toggle
const view3DBtn = document.getElementById('view3DBtn');
const mapContainer = document.querySelector('.map-container');
const threeDView = document.getElementById('threeDView');
let is3DView = false;

view3DBtn.addEventListener('click', () => {
  is3DView = !is3DView;
  if (is3DView) {
    mapContainer.style.opacity = '0';
    setTimeout(() => {
      mapContainer.style.display = 'none';
      threeDView.classList.add('active');
    }, 300);
  } else {
    threeDView.classList.remove('active');
    mapContainer.style.display = 'block';
    setTimeout(() => {
      mapContainer.style.opacity = '1';
    }, 50);
  }
});

// Export for use in terrain.js
export { viewer };