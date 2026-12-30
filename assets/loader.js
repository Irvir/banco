const secciones = [
  ['mis-cuentas', 'cta'],
  ['estimacion', 'est'],
  ['apv', 'apv'],
  ['deposito-a-plazo', 'dap'],
  ['config', 'cfg'],
  ['cuenta', 'cue'],
  ['ayuda', 'ayuda']
];

async function cargarInterfaz() {
  const destino = document.getElementById('views');
  try {
    const plantillas = await Promise.all(secciones.map(async ([archivo, id]) => {
      const respuesta = await fetch(`/views/${archivo}.html`);
      if (!respuesta.ok) throw new Error(`No se pudo cargar ${archivo} (${respuesta.status})`);
      const contenido = await respuesta.text();
      if (!contenido.includes(`id="${id}"`)) throw new Error(`La sección ${archivo} no es válida`);
      return contenido;
    }));
    destino.innerHTML = plantillas.join('\n');

    const aplicacion = document.createElement('script');
    aplicacion.src = '/assets/app.js';
    aplicacion.onerror = () => {
      destino.textContent = 'No se pudo cargar la aplicación. Recarga la página o inténtalo más tarde.';
    };
    document.body.append(aplicacion);
  } catch (error) {
    destino.textContent = error.message;
    const mensaje = document.getElementById('authMessage');
    if (mensaje) {
      mensaje.textContent = 'No se pudieron cargar las secciones. Recarga la página o inténtalo más tarde.';
      mensaje.className = 'auth-message error';
    }
  }
}

cargarInterfaz();
