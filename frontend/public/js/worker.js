import { simulate } from './algoritmos/montecarlo.js';
import { detect } from './algoritmos/segmentacion.js';
onmessage = ({ data }) => {
  try {
    if (data.image) postMessage({ loops: detect(data.image, data.point, data.tolerance) });
    else postMessage({ result: simulate(data, (p) => postMessage({ progress: p })) });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
