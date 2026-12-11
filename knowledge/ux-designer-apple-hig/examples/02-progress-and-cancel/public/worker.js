// Stand-in for the restore worker: 4 stages, a progress message per stage.
const STAGES = ['Preparing photo', 'Removing scratches', 'Reducing noise', 'Sharpening and enlarging'];
self.onmessage = (e) => {
  const { stallAfter = Infinity, stageMs = 250 } = e.data;
  let i = 0;
  const step = () => {
    if (i >= STAGES.length) { self.postMessage({ type: 'done' }); return; }
    self.postMessage({ type: 'progress', step: i + 1, of: STAGES.length, label: STAGES[i] });
    if (i + 1 >= stallAfter) return;                // simulate a stuck stage: no more messages
    i++; setTimeout(step, stageMs);
  };
  step();
};
