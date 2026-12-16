// Keep the photographic atlas available while WebGL loads or if the device cannot render it.
window.createCityWalk = function (canvas) {
  let render, position = 0;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    import("./city-streets.js").then(({ createStreets }) => {
      render = createStreets(canvas);
      render(position);
    }).catch(() => canvas.hidden = true);
  }, { rootMargin: "800px" });
  observer.observe(canvas);
  return next => { position = next; if (render) render(position); };
};
