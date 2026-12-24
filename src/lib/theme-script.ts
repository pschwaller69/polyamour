export const THEME_KEY = 'polyamour-theme';

/**
 * Script exécuté dans <head> avant l'affichage : pose la classe « dark » sans
 * flash blanc. Il retient aussi l'événement d'installation, qui peut arriver
 * avant que React ne soit prêt.
 */
export const headScript = `(function(){try{var c=localStorage.getItem('${THEME_KEY}');var d=c==='dark'||(c!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__installPrompt=e;});})();`;
