import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceCanal} from '../src/pure/canal.js'

test('过渡前正常前进',()=>{
  const car={speed:30,z:400,passage:0}
  advanceCanal(car,1)
  assert.deepEqual(car,{speed:30,z:370,passage:0})
})
test('全速多次绕回，车位始终在河道内',()=>{
  const car={speed:70,z:400,passage:0}
  let wraps=0
  for(let i=0;i<1200;i++){
    const before=car.z
    advanceCanal(car,.09)
    if(car.z>before){
      wraps++
      assert.ok(car.passage>=.5&&car.passage<.63)
    }
    assert.ok(Math.abs(car.z)<490)
  }
  assert.equal(wraps,8)
})
test('回绕中刹停也能完成过渡，位置只重置一次',()=>{
  const car={speed:0,z:-445,passage:.19}
  for(let i=0;i<45;i++)advanceCanal(car,1/60)
  assert.deepEqual(car,{speed:0,z:447,passage:0})
})
