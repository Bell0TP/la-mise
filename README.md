# La Mise

Recetario en español publicado en [GitHub Pages](https://bell0tp.github.io/la-mise/). Incluye un índice por categorías y letras, búsqueda por nombre, despensa por ingredientes, fichas imprimibles y un editor.

## Administrar

1. Abre el [panel de administración](https://bell0tp.github.io/la-mise/admin.html).
2. En la cuenta Bell0TP, crea un [token de acceso específico](https://github.com/settings/personal-access-tokens/new?name=La%20Mise&contents=write). Limita el acceso a la-mise y concede **Contents: Read and write**.
3. Conecta el panel e indica los cambios. Puedes crear, editar, ocultar, volver a mostrar y enviar recetas a una papelera recuperable.
4. Cada cambio crea un commit en la rama main y GitHub Pages actualiza la web. Puedes consultar la publicación en [Actions](https://github.com/Bell0TP/la-mise/actions).

El panel envía el token por HTTPS a la API de GitHub y lo conserva en memoria durante la sesión. El repositorio es público. Ocultar o eliminar una ficha del catálogo no borra el contenido del repositorio ni del historial.

El panel permite corregir la dificultad estimada y marcar las fichas que se hayan probado en cocina. Las favoritas, las recetas cocinadas por cada visitante y la lista de la compra se guardan en su navegador. Cambiar las raciones ajusta la lista de ingredientes y la versión impresa de cada ficha.

El menú semanal guarda comidas y cenas con sus raciones en el navegador. Al pasar una semana a la compra, la lista conserva los ingredientes añadidos manualmente y sustituye los de la semana anterior. Los clásicos incluyen trucos, sustituciones económicas e imágenes ilustrativas. Desde el panel se pueden personalizar los consejos, enlazar fotos propias y anotar qué se ajustó en las pruebas de cocina. El modo cocina mantiene el paso y los temporizadores al volver a la ficha o recargar en la misma pestaña. Desde Mis recetas se puede exportar e importar una copia de los datos personales.

## Catálogo

El catálogo contiene 2.130 fichas, incluidas 1.032 de cocina diaria. La colección de diario incorpora 24 clásicos con elaboración propia y 1.008 variaciones de platos sencillos con distintas bases y acompañamientos. El panel permite activar o quitar la etiqueta de diario en cada ficha. Las recetas están pendientes de pruebas en cocina.

Las elaboraciones de las variantes combinan los pasos de la preparación principal con los del acompañamiento en el orden de cocinado. Los ingredientes aparecen separados por preparación. En el panel puedes crear un grupo poniendo su nombre entre corchetes en una línea anterior a sus ingredientes.

Para regenerar las recetas iniciales, edita los archivos de catalogo y ejecuta:

```sh
python catalogo/generar.py
```

Los cambios del editor se guardan por separado en cambios.json. Para probar en local, ejecuta `python -m http.server 8768` en la raíz y abre `http://localhost:8768`.

Las fichas públicas tienen una URL HTML, un índice en `recetas/` y un mapa del sitio en `sitemap.xml`. El panel actualiza las fichas y el catálogo en un único commit. Después de editar el catálogo o la plantilla HTML fuera del panel, ejecuta `node catalogo/publicar.mjs` y guarda los archivos generados en el mismo commit.

