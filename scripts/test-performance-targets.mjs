import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyTargetDraft, validateTargetDraft, draftFromTarget, targetProgress, targetDisplay,
  targetTitle, parseTargetTime, formatTargetTime, localTargetWeek, targetActualText } from '../src/lib/performanceTargets.ts';

function target(draft, actual) {
  return { ...validateTargetDraft({...emptyTargetDraft,...draft}), id:'test', updated_at:'test', actual_value:actual };
}
test('strength goals use actual completed-set values and match exercise names', () => {
  const t = target({kind:'lift_weight', exercise:'Barbell Bench Press',value:'225'},185);
  assert.equal(targetTitle(t),'Barbell Bench Press'); assert.equal(targetProgress(t).reached,false);
  assert.equal(targetProgress({...t,actual_value:225}).reached,true);
  assert.equal(targetProgress({...t,actual_value:null}).fraction,0);
  assert.throws(()=>validateTargetDraft({...emptyTargetDraft,value:'225'}));
  assert.throws(()=>target({kind:'lift_reps',exercise:'Push Up',value:'12.5'},null));
});
test('distance is canonical meters with preferred display units', () => {
  const t = target({kind:'run_distance',value:'5',unit:'km'},4200);
  assert.equal(t.target_value,5000); assert.equal(targetDisplay(t,t.target_value).value,'5');
  assert.equal(targetProgress(t).fraction,0.84); assert.equal(draftFromTarget(t).value,'5');
  const miles = target({kind:'run_distance',value:'2.5',unit:'mi'},4023.36);
  assert.equal(miles.target_value,4023.36); assert.equal(targetProgress(miles).reached,true);
});
test('timed distance and pace use lower-is-better (no logs are not a record)', () => {
  const t = target({kind:'run_time',value:'25:00',distance:'5',unit:'km'},1710);
  assert.equal(t.target_distance_meters,5000); assert.equal(t.target_value,1500);
  assert.equal(targetTitle(t),'5 km run'); assert.equal(targetProgress(t).reached,false);
  assert.equal(targetProgress({...t,actual_value:1499}).reached,true);
  assert.equal(targetProgress({...t,actual_value:null}).reached,false);
  assert.equal(targetProgress({...t,actual_value:0}).reached,false);
  assert.equal(parseTargetTime('1:02:03'),3723);
  assert.equal(formatTargetTime(3723),'1:02:03');
  assert.ok(Number.isNaN(parseTargetTime('10:90')));
  assert.throws(()=>target({kind:'run_time',value:'25:00',distance:'0',unit:'km'},null));
});
test('weekly goals use local Monday and show real zero', () => {
  assert.equal(localTargetWeek(new Date(2026,11,29,12)),'2026-12-28');
  assert.equal(localTargetWeek(new Date(2027,0,3,12)),'2026-12-28');
  const t = target({kind:'weekly_workouts',value:'3'},0);
  assert.equal(targetActualText(t),'This week: 0 sessions');
  assert.equal(targetProgress({...t,actual_value:4}).fraction,1);
});
test('reject malformed or nonpositive goals', () => {
  for(const value of ['0','-1','Infinity','1e2','']) assert.throws(()=>target({kind:'weekly_minutes',value},null));
});
