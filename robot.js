import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class Robot {
  constructor(scene, world, options = {}) {
    this.id = options.id ?? 'robot';
    this.scene = scene;
    this.world = world;
    this.size = options.size ?? 1.0;
    this.color = options.color ?? 0x3b82f6;
    this.initialPos = (options.position ?? new THREE.Vector3(0, 2, 0)).clone();

    // Movement tuning
    this.moveForce = options.moveForce ?? 18;
    this.turnTorque = options.turnTorque ?? 6;

    this._buildMesh();
    this._buildPhysics();
    this._buildCamera();
  }

  _buildMesh() {
    const s = this.size;
    const geo = new THREE.BoxGeometry(s, s, s);
    const mat = new THREE.MeshStandardMaterial({
      color: this.color,
      roughness: 0.35,
      metalness: 0.3
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;

    // Small dark visor on the front (-Z) face so orientation is obvious
    const visorGeo = new THREE.BoxGeometry(s * 0.65, s * 0.25, s * 0.12);
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.4 });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, s * 0.12, -s * 0.5);
    this.mesh.add(visor);

    // Local axis helper attached to the robot (Red=X, Green=Y, Blue=Z)
    const axes = new THREE.AxesHelper(s * 1.1);
    this.mesh.add(axes);

    this.mesh.position.copy(this.initialPos);
    this.scene.add(this.mesh);
  }

  _buildPhysics() {
    const half = this.size / 2;
    this.body = new CANNON.Body({
      mass: 1.5,
      shape: new CANNON.Box(new CANNON.Vec3(half, half, half)),
      position: new CANNON.Vec3(this.initialPos.x, this.initialPos.y, this.initialPos.z),
      // Damping makes flying feel responsive and controllable
      linearDamping: 0.85,
      angularDamping: 0.9
    });
    this.world.addBody(this.body);
  }

  _buildCamera() {
    this.camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 150);
    // Mount camera just in front of the robot's front face (-Z)
    this.camera.position.set(0, this.size * 0.15, -this.size * 0.56);
    this.mesh.add(this.camera);
  }

  applyControlInput(keys) {
    // Local translation vector (robot's own axes)
    const localForce = new CANNON.Vec3(0, 0, 0);
    if (keys.has('w')) localForce.z -= 1; // Forward
    if (keys.has('s')) localForce.z += 1; // Backward
    if (keys.has('a')) localForce.x -= 1; // Left
    if (keys.has('d')) localForce.x += 1; // Right
    if (keys.has('e')) localForce.y += 1; // Up
    if (keys.has('q')) localForce.y -= 1; // Down

    if (localForce.lengthSquared() > 0) {
      localForce.normalize();
      localForce.scale(this.moveForce, localForce);
      const worldForce = this.body.quaternion.vmult(localForce);
      this.body.applyForce(worldForce);
    }

    // Local rotation vector (robot's own axes)
    const localTorque = new CANNON.Vec3(0, 0, 0);
    if (keys.has('i')) localTorque.x += 0.1; // Pitch up
    if (keys.has('k')) localTorque.x -= 0.1; // Pitch down
    if (keys.has('j')) localTorque.y += 0.1; // Yaw left
    if (keys.has('l')) localTorque.y -= 0.1; // Yaw right
    if (keys.has('u')) localTorque.z += 0.1; // Roll left
    if (keys.has('o')) localTorque.z -= 0.1; // Roll right

    if (localTorque.lengthSquared() > 0) {
      localTorque.normalize();
      localTorque.scale(this.turnTorque, localTorque);
      const worldTorque = this.body.quaternion.vmult(localTorque);
      this.body.applyTorque(worldTorque);
    }
  }

  reset(position = this.initialPos) {
    this.body.position.set(position.x, position.y, position.z);
    this.body.velocity.set(0, 0, 0);
    this.body.angularVelocity.set(0, 0, 0);
    this.body.quaternion.set(0, 0, 0, 1);
  }

  update() {
    this.mesh.position.copy(this.body.position);
    this.mesh.quaternion.copy(this.body.quaternion);
  }
}