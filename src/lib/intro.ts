export const INTRO_KEY = "pegasus-intro";

/** Runs in <head> before the first paint, so a visitor who has seen the loader this session never sees a flash of it. */
export const INTRO_SCRIPT = `try{if(sessionStorage.getItem("${INTRO_KEY}"))document.documentElement.dataset.intro="seen"}catch(e){}`;
