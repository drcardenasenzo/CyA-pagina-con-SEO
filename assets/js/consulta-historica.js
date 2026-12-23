(() => {
  // Los enlaces anteriores llegan a una respuesta dentro del acordeón de servicios.
  function mostrarConsulta() {
    const item = document.getElementById(location.hash.slice(1));
    if (!item?.hasAttribute("data-consulta-historica")) return;
    const boton = item.querySelector(".faq-question");
    if (!boton) return;
    if (boton.getAttribute("aria-expanded") !== "true") boton.click();
    boton.focus({ preventScroll: true });
    item.scrollIntoView({ block: "start", behavior: "instant" });
  }
  window.addEventListener("hashchange", mostrarConsulta);
  mostrarConsulta();
})();
