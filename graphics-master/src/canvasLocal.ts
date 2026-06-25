import * as THREE from
'https://cdn.jsdelivr.net/npm/three@0.160/build/three.module.js';


import {OrbitControls}

from
'https://cdn.jsdelivr.net/npm/three@0.160/examples/jsm/controls/OrbitControls.js';


import {GLTFLoader}

from
'https://cdn.jsdelivr.net/npm/three@0.160/examples/jsm/loaders/GLTFLoader.js';



export class CanvasLocal{


scene:THREE.Scene;

camera:THREE.PerspectiveCamera;

renderer:THREE.WebGLRenderer;

controls:OrbitControls;


modelo:any;

animaciones:any;

mezclador:any;


reproducir=false;



constructor(canvas:HTMLCanvasElement){


this.scene =
new THREE.Scene();


this.scene.background =
new THREE.Color(0xaaaaaa);



this.camera =
new THREE.PerspectiveCamera(

60,

window.innerWidth/window.innerHeight,

0.1,

1000

);



this.camera.position.set(

5,

5,

10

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



// luces

let luz =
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



// piso

this.scene.add(

new THREE.GridHelper(

20,

20

)

);



this.animar();



}



cargarModelo(archivo:File){



const url =
URL.createObjectURL(archivo);



const loader =
new GLTFLoader();



loader.load(

url,

(gltf)=>{


this.modelo =
gltf.scene;



this.scene.add(

this.modelo

);



this.animaciones =
gltf.animations;



if(this.animaciones.length>0){


this.mezclador =
new THREE.AnimationMixer(

this.modelo

);



this.animaciones.forEach(

(anim:any)=>{


let accion =

this.mezclador.clipAction(anim);


accion.play();


}

);


}



}


);



}





actualizarAnimacion(){


if(this.mezclador){


this.mezclador.update(

0.016

);

}


}




animar=()=>{


requestAnimationFrame(

this.animar

);



this.actualizarAnimacion();



this.controls.update();



this.renderer.render(

this.scene,

this.camera

);



}



}