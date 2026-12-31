import { element } from './dom';

export function showLoadProgress(share: number): void {
  const percent = Math.round(share * 100);
  const preloader = element('preloader');
  preloader.style.setProperty('--loaded', String(share));
  preloader.setAttribute('aria-valuenow', String(percent));
  element('preloader-count').textContent = `${percent}%`;
}

/** Movement that starts by itself needs a way to stop it (WCAG 2.2.2). */
export function showPauseButton(togglePlay: () => boolean): void {
  const button = element<HTMLButtonElement>('pause');
  button.hidden = false;
  button.addEventListener('click', () => {
    button.textContent = togglePlay() ? 'Pause film' : 'Play film';
  });
}
