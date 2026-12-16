const classics = [
  ["macarrones-con-tomate-y-atun", "Reduce el tomate hasta que al pasar la cuchara se vea el fondo un segundo. Añade el atún al final para que conserve los trozos.", "Usa caballa en conserva si está mejor de precio. Si viene en aceite de oliva, aprovecha un poco para el sofrito."],
  ["espaguetis-a-la-carbonara", "Liga la salsa en la sartén fuera del fuego. Añade agua de cocción a cucharadas para ajustar la textura sin cuajar las yemas.", "Si el guanciale sube mucho el precio, usa panceta curada. Un queso de oveja curado puede sustituir al pecorino."],
  ["tortilla-de-patatas-y-cebolla", "Corta las patatas del mismo grosor. Escúrrelas antes de mezclarlas con el huevo para evitar una tortilla aceitosa.", "Aprovecha patatas de cualquier variedad y usa una sartén más pequeña para que la tortilla quede alta."],
  ["lentejas-estofadas-con-verduras", "Aplasta un poco de patata y lenteja contra el borde de la cazuela y devuélvelo al guiso para darle cuerpo.", "Cambia parte de la zanahoria por el puerro, la calabaza o el apio que tengas a mano."],
  ["arroz-con-pollo-y-verduras", "Deja que el tomate pierda el agua antes de añadir el arroz. El sabor del sofrito se nota más cuando queda concentrado.", "Sustituye la pechuga por contramuslo deshuesado o usa un puñado de verduras congeladas."],
  ["pollo-al-limon-con-patatas-de-sarten", "Dora las patatas cocidas un par de minutos sin moverlas. Así forman una costra antes de bañarlas con el jugo.", "Si falta limón, desglasa la sartén con un poco de vinagre de sidra diluido en agua."],
  ["salmon-a-la-plancha-con-ensalada-de-pepino", "Seca la piel con papel y deja que se despegue sola de la sartén antes de darle la vuelta.", "Usa filetes de trucha o de caballa con piel. Puedes cambiar el eneldo por perejil."],
  ["quesadilla-de-jamon-cocido-y-queso", "Pon queso en las dos caras interiores y seca el tomate. El queso fundido sujeta el relleno sin empapar la tortilla.", "Aprovecha cualquier queso que funda y cambia el jamón por un poco de pollo ya cocinado."],
  ["espaguetis-a-la-bolonesa", "Pica muy fino la verdura y dora la carne antes de verter el tomate. Si la sartén se llena, trabaja en dos tandas.", "Usa carne picada mixta o sustituye parte de la carne por lentejas cocidas y escurridas."],
  ["espaguetis-al-ajillo-con-guindilla", "Apaga el fuego al ver el primer tono dorado del ajo. El calor del aceite seguirá cocinándolo.", "Si no tienes guindilla, usa una pizca de pimentón picante fuera del fuego."],
  ["espaguetis-con-gambas-al-ajillo", "Seca bien las gambas para que se doren en la sartén. Mezcla con la pasta solo al final.", "Puedes usar gambas congeladas bien descongeladas y escurridas en lugar de frescas."],
  ["espaguetis-con-tomate-ajo-y-aceitunas", "Prueba la salsa después de incorporar aceitunas y alcaparras. Las dos ya aportan parte de la sal.", "Si no tienes alcaparras, termina la salsa con un chorrito de vinagre y añade un poco más de aceituna."],
  ["macarrones-gratinados-con-chorizo", "Cuece la pasta dos minutos menos y mézclala con la salsa aún jugosa. Gratina al final a calor fuerte hasta dorar la superficie.", "Con menos chorizo y un poco de pimentón ahumado mantienes el sabor. Usa el queso curado que quede en la nevera."],
  ["macarrones-con-salsa-cremosa-de-queso", "Añade el queso rallado con la cazuela fuera del fuego y remueve. Si espesa demasiado, afloja con un chorrito de leche.", "Aprovecha restos de quesos que fundan bien, como gouda, edam o cheddar."],
  ["macarrones-con-tomate-y-albondigas", "Haz todas las albóndigas del mismo tamaño y dóralas primero. Así terminan de cocinarse a la vez dentro del tomate.", "Puedes hacerlas con carne mixta y pan del día anterior rallado."],
  ["macarrones-con-pollo-y-champinones", "Saltea los champiñones en una sartén amplia y caliente. Añade la leche después de que evaporen su agua y se doren.", "Usa champiñones laminados congelados y saltea bien hasta que evaporen el agua."],
  ["arroz-a-la-cubana-con-platano-dorado", "Deja reposar el arroz tapado un par de minutos y sepáralo con un tenedor antes de servir.", "Un plátano maduro corriente vale para dorarlo. Usa tomate triturado de bote para el sofrito."],
  ["garbanzos-con-espinacas-y-pan-majado", "Tritura el pan tostado con poca agua al principio y ajusta en la cazuela. El majado liga mejor si entra espeso.", "Puedes usar espinacas congeladas bien escurridas y picatostes de pan duro."],
  ["ensaladilla-de-patata-atun-y-huevo", "Aliña la patata templada con un poco de vinagre. Incorpora la mayonesa cuando la patata se haya enfriado.", "Usa caballa en conserva o reduce el atún y añade guisantes cocidos."],
  ["fajitas-de-pollo-con-pimientos", "Cocina los pimientos y el pollo en tandas para que la sartén se mantenga caliente y no se cuezan en su propio jugo.", "Con un solo color de pimiento y algo más de cebolla también quedan bien."],
  ["merluza-al-horno-con-patatas-y-cebolla", "Pon el pescado cuando las patatas ya estén tiernas. Así no tiene que esperar en el horno a que se haga la base.", "Usa lomos de merluza congelados, descongelados y bien secos, o cambia a bacalao fresco."],
  ["tostada-de-tomate-rallado-y-jamon", "Escurre el tomate rallado unos segundos y ponlo justo antes de comer para conservar el crujiente.", "Aprovecha pan del día anterior y usa un tomate de rama bien maduro."],
  ["tortitas-de-platano-y-avena", "Haz tortitas pequeñas y espera a que el borde pierda brillo antes de darles la vuelta.", "Usa plátanos muy maduros, incluso de los que ya has congelado. Descongélalos y escurre el exceso de líquido."],
  ["yogur-con-manzana-y-avena-crujiente", "Enfría la avena tostada en una sola capa y rómpela sobre el yogur justo antes de servir.", "Usa pera o fruta de temporada y yogur natural de formato grande."],
];

export const classicIds = classics.map(([id]) => id);
export const classicInfo = new Map(classics.map(([id, tip, swap], i) => [
  id, { tip, swap, photo: "./assets/clasico-" + (i + 1) + ".webp" },
]));

