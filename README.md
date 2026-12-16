# La Mise

Recetario en español publicado en [GitHub Pages](https://bell0tp.github.io/la-mise/). Incluye un índice por categorías y letras, búsqueda por nombre, despensa por ingredientes, fichas imprimibles y un editor.

## Administrar

1. Abre el [panel de administración](https://bell0tp.github.io/la-mise/admin.html).
2. En la cuenta Bell0TP, crea un [token de acceso específico](https://github.com/settings/personal-access-tokens/new?name=La%20Mise&contents=write). Limita el acceso a la-mise y concede **Contents: Read and write**.
3. Conecta el panel e indica los cambios. Puedes crear, editar, ocultar, volver a mostrar y enviar recetas a una papelera recuperable.
4. Cada cambio crea un commit en la rama main y GitHub Pages actualiza la web. Puedes consultar la publicación en [Actions](https://github.com/Bell0TP/la-mise/actions).

El panel envía el token por HTTPS a la API de GitHub y lo conserva en memoria durante la sesión. El repositorio es público. Ocultar o eliminar una ficha del catálogo no borra el contenido del repositorio ni del historial.

## Catálogo

El catálogo contiene 1.098 fichas. La selección de portada incluye tres platos desarrollados individualmente con imágenes generadas para ilustrarlos. El resto combina preparaciones base, ingredientes principales y guarniciones o salsas con fórmulas separadas. Las propuestas son de inspiración gastronómica y están pendientes de pruebas en cocina. Las estrellas Michelin se conceden a restaurantes.

Para regenerar las recetas iniciales, edita los archivos de catalogo y ejecuta:

```sh
python catalogo/generar.py
```

Los cambios del editor se guardan por separado en cambios.json. Para probar en local, ejecuta `python -m http.server 8768` en la raíz y abre `http://localhost:8768`.

