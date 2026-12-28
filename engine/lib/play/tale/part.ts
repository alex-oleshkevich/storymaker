import { UP, type Host, type Play } from '../../../src/api.ts';

export default (h: Host, o: { tale: string }): Play => {
  h.frame(`tales/${o.tale}/index.html`, ending => h.done(ending));
  return { tick() {}, want: () => UP };
};
