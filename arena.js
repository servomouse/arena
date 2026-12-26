import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class Arena {
  constructor(scene, world, options = {}) {
    this.scene = scene;
    this.world = world;
    this.width = options.width ?? 24;
    this.depth = options.depth ?? 24;
    this.dynamicObjects = []; // { mesh, body } pairs to sync each frame

    this._setupLights();
    this._buildPlatform();
    this._buildStaticObstacles();
    this._buildMovableObjects();
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(14, 22, 12);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 60;
    const d = 16;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    this.scene.add(dirLight);
  }

  _buildPlatform() {
    const thickness = 0.6;
    const geo = new THREE.BoxGeometry(this.width, thickness, this.depth);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.85,
      metalness: 0.1
    });
    const floorMesh = new THREE.Mesh(geo, mat);
    floorMesh.position.y = -thickness / 2;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    const grid = new THREE.GridHelper(this.width, 24, 0x3b82f6, 0x374151);
    grid.position.y = 0.01;
    this.scene.add(grid);

    const floorBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Box(new CANNON.Vec3(this.width / 2, thickness / 2, this.depth / 2)),
      position: new CANNON.Vec3(0, -thickness / 2, 0)
    });
    this.world.addBody(floorBody);
  }

  _addBox({ size, pos, color, mass = 0 }) {
    const [w, h, d] = size;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: mass === 0 ? 0.7 : 0.4,
      metalness: mass === 0 ? 0.2 : 0.1
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    const body = new CANNON.Body({
      mass,
      shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)),
      position: new CANNON.Vec3(pos[0], pos[1], pos[2]),
      linearDamping: 0.35,
      angularDamping: 0.35
    });
    this.world.addBody(body);

    if (mass > 0) {
      this.dynamicObjects.push({ mesh, body });
    }
  }

  _buildStaticObstacles() {
    const staticColor = 0x4b5563;

    // Low perimeter curb walls
    const wallH = 1.0;
    const wallT = 0.5;
    this._addBox({ size: [this.width, wallH, wallT], pos: [0, wallH / 2, -this.depth / 2], color: staticColor });
    this._addBox({ size: [this.width, wallH, wallT], pos: [0, wallH / 2, this.depth / 2], color: staticColor });
    this._addBox({ size: [wallT, wallH, this.depth], pos: [-this.width / 2, wallH / 2, 0], color: staticColor });
    this._addBox({ size: [wallT, wallH, this.depth], pos: [this.width / 2, wallH / 2, 0], color: staticColor });

    // Fixed pillars / barriers
    this._addBox({ size: [1.5, 5, 1.5], pos: [-5, 2.5, -4], color: 0x374151 });
    this._addBox({ size: [1.5, 4, 1.5], pos: [5, 2.0, -4], color: 0x374151 });
    this._addBox({ size: [5, 2, 1], pos: [0, 1.0, -7], color: 0x374151 });
  }

  _buildMovableObjects() {
    // Lightweight crates the robot can push/bump in 3D space
    this._addBox({ size: [1.4, 1.4, 1.4], pos: [-2.5, 0.7, 2], color: 0xf59e0b, mass: 1.5 });
    this._addBox({ size: [1.2, 1.2, 1.2], pos: [2.5, 0.6, 1], color: 0x10b981, mass: 1.0 });
    this._addBox({ size: [1.0, 2.0, 1.0], pos: [0, 1.0, -1.5], color: 0xef4444, mass: 0.8 });
    this._addBox({ size: [1.6, 0.8, 1.6], pos: [-6, 1.5, 4], color: 0xa855f7, mass: 1.2 });
  }

  update() {
    for (const obj of this.dynamicObjects) {
      obj.mesh.position.copy(obj.body.position);
      obj.mesh.quaternion.copy(obj.body.quaternion);
    }
  }
}