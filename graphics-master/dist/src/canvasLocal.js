import * as THREE from 
'https://cdn.jsdelivr.net/npm/three@0.160/build/three.module.js';


import { OrbitControls } from 
'https://cdn.jsdelivr.net/npm/three@0.160/examples/jsm/controls/OrbitControls.js';


import { GLTFLoader } from 
'https://cdn.jsdelivr.net/npm/three@0.160/examples/jsm/loaders/GLTFLoader.js';



export class CanvasLocal{


constructor(canvas){


this.scene =
new THREE.Scene();


this.scene.background =
new THREE.Color(0xaaaaaa);



this.camera =
new THREE.PerspectiveCamera(

60,

window.innerWidth /
window.innerHeight,

0.1,

1000

);



this.camera.position.set(

0,

2,

6

);



this.renderer =
new THREE.WebGLRenderer({

canvas:canvas,

antialias:true

});



this.renderer.setSize(

window.innerWidth,

window.innerHeight

);



this.controls =
new OrbitControls(

this.camera,

this.renderer.domElement

);



this.controls.enableZoom=true;

this.controls.enableRotate=true;

this.controls.enablePan=true;



// Luces


const luz =
new THREE.DirectionalLight(

0xffffff,

3

);


luz.position.set(

10,

10,

10

);


this.scene.add(luz);



this.scene.add(

new THREE.AmbientLight(

0xffffff,

1

)

);



// Piso


this.scene.add(

new THREE.GridHelper(

20,

20

)

);



this.modelo=null;

this.mixer=null;

this.reproduciendo=false;



this.reloj =
new THREE.Clock();



this.animar();


window.addEventListener(

"resize",

()=>this.resize()

);


}





cargarModelo(archivo){



// quitar modelo anterior

if(this.modelo){

this.scene.remove(

this.modelo

);

}



const url =

URL.createObjectURL(

archivo

);



const loader =
new GLTFLoader();



loader.load(

url,

(gltf)=>{


this.modelo =
gltf.scene;



// Centrar modelo


const caja =
new THREE.Box3()
.setFromObject(

this.modelo

);



const centro =
caja.getCenter(

new THREE.Vector3()

);



this.modelo.position.x =
-centro.x;


this.modelo.position.y =
-centro.y;


this.modelo.position.z =
-centro.z;



// Escala automática


const tamaño =
caja.getSize(

new THREE.Vector3()

);



const max =
Math.max(

tamaño.x,

tamaño.y,

tamaño.z

);



this.modelo.scale.set(

3/max,

3/max,

3/max

);



this.scene.add(

this.modelo

);




// Animaciones Blender


if(
gltf.animations.length>0
){


this.mixer =
new THREE.AnimationMixer(

this.modelo

);



this.animaciones=[];



gltf.animations.forEach(

(anim)=>{


let accion =

this.mixer
.clipAction(anim);



this.animaciones.push(

accion

);


}

);


}



},

undefined,


(error)=>{

console.log(error);

}

);


}






play(){


if(
this.animaciones
){


this.reproduciendo =
!this.reproduciendo;



this.animaciones.forEach(

(a)=>{


if(this.reproduciendo)

a.play();

else

a.stop();


}

);


}


}





animar(){


requestAnimationFrame(

()=>this.animar()

);



let delta =
this.reloj.getDelta();



if(this.mixer)

this.mixer.update(delta);



this.controls.update();



this.renderer.render(

this.scene,

this.camera

);


}





resize(){


this.camera.aspect =
window.innerWidth /
window.innerHeight;


this.camera.updateProjectionMatrix();


this.renderer.setSize(

window.innerWidth,

window.innerHeight

);


}



}