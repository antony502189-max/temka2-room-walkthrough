// Measurements in metres. U points down the Z axis and W faces into the room (+X).
export const panels = [
  {id:'left', origin:[2.788,.086,14.21], width:5.005, height:1.985},
  {id:'right',origin:[2.728,.086,5.713], width:5.245, height:2.065}
];
export const construction={acrylic:.006,standoff:.025,moduleLimit:1.35,joint:.004};
export const exhibitView={id:'belarus',label:'Панно',position:[8.69,1.04,.50],yaw:2.158,pitch:.046};

// Opposite the heraldry, the window recess faces –X. Its local U runs toward the window (+Z).
export const polesieWall = {origin:[8.953,.083,9.235],width:4.71,height:2.16};
export const polesieView = {id:'aisty',label:'Аисты у окна',position:[5.54,1.62,10.89],yaw:-1.775,pitch:-.135};
