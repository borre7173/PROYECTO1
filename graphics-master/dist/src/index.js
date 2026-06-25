import {CanvasLocal}

from "./canvasLocal.js";



const canvas =
document.getElementById(

"circlechart"

);



const visor =
new CanvasLocal(canvas);



const archivo =
document.getElementById(

"archivo"

);



archivo.addEventListener(

"change",

(e)=>{


const modelo =
e.target.files[0];


if(modelo){

visor.cargarModelo(

modelo

);

}


});




document
.getElementById("play")
.addEventListener(

"click",

()=>{


visor.play();


}

);