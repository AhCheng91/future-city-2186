// Keep the end of the physical canal beyond the camera. Complete the
// transition on a clock, even when the driver brakes halfway through.
export function advanceCanal(car,dt){
  car.z-=car.speed*dt
  if(car.z<=-444||car.passage>0){
    const before=car.passage
    car.passage+=dt/.74
    if(before<.5&&car.passage>=.5)car.z+=892
    if(car.passage>=1)car.passage=0
  }
}
