// Classic worker. In the real app this would start with importScripts('/vendor/opencv-<ver>.js').
self.onmessage = (e) => {
  const { id, type } = e.data;
  if (type === 'invert') {                     // stands in for a cv.* pipeline
    const px = new Uint8ClampedArray(e.data.buffer);
    const out = new Uint8ClampedArray(px.length);
    for (let i = 0; i < px.length; i++) out[i] = 255 - px[i];
    self.postMessage({ id, type: 'result', received: px.length, buffer: out.buffer }, [out.buffer]);
  } else if (type === 'busy') {                // CPU-bound work for N ms
    const end = Date.now() + e.data.ms; while (Date.now() < end) {}
    self.postMessage({ id, type: 'result' });
  } else if (type === 'hang') {                // simulates a stuck job
    for (;;) {}
  }
};
