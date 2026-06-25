import {CanvasLocal}

from "./canvasLocal.js";



const canvas =

document.getElementById(

"circlechart"

)

as HTMLCanvasElement;



const visor =

new CanvasLocal(canvas);



const input =

document.getElementById(

"modelo"

)

as HTMLInputElement;



input.addEventListener(

"change",

()=>{


let archivo =

input.files![0];



visor.cargarModelo(

archivo

);



}

);