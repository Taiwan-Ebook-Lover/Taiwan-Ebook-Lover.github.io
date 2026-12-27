// A Deploy removes the files of the Release before it. A page that was opened earlier still names
// those files, so a part that it asks for only then is gone. The browser keeps every module that a
// page has loaded for as long as the page is open, so the page loads all of its parts early.
import { pageSettled } from './pageSettled';

type LoadPart = () => Promise<unknown>;

const waiting: LoadPart[] = [];
let isLoadingAll = false;

const loadEarly = (load: LoadPart) => {
  // Not an error yet: whoever needs the part asks for it again, and that failure is reported.
  load().catch(() => {});
};

/**
 * Marks a part of the site that loads on its own, as in `lazy(sitePart(() => import('./Part')))`.
 * It loads when it is needed, or once the page has settled.
 */
export const sitePart = <Load extends LoadPart>(load: Load): Load => {
  // A part can name further parts, which are only known once its own code has run.
  if (isLoadingAll) loadEarly(load);
  else waiting.push(load);
  return load;
};

/** Loads every part that the page has not needed yet, without slowing down its first content. */
export const loadAllParts = async () => {
  await pageSettled();
  isLoadingAll = true;
  waiting.splice(0).forEach(loadEarly);
};
