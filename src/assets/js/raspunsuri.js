/* Întrebările din /incepe. Workerul acceptă la numărat doar aceste răspunsuri. */
export const ROLES = {
  antreprenor: "Am o firmă",
  contabil: "Sunt contabil și lucrez singur",
  cabinet: "Am un cabinet cu echipă"
};

/* Valoarea e limita de sus a intervalului, folosită la alegerea planului. */
export const INVOICES = { f100: ["Până la 100", 100], f300: ["Între 101 și 300", 300], f1000: ["Între 301 și 1.000", 1000], peste1000: ["Peste 1.000", 5000] };
export const FIRMS_COUNT = { c10: ["Până la 10", 10], c30: ["Între 11 și 30", 30], peste30: ["Peste 30", 5000] };

export const PAINS = {
  plati: "Mi-e teamă că plătesc ceva greșit",
  tva: "Nu știu sigur ce TVA se deduce",
  timp: "Pierd timp cu aceleași întrebări",
  furnizori: "Furnizorii nu corectează facturile"
};

/* Modulele de după facturi: planuri, nu funcții existente. */
export const MODULES = {
  juridic: ["Contracte și juridic", "Termene, reînnoiri și notificări pregătite"],
  incasari: ["Încasări", "Cine îți datorează bani și mesaje de reamintire"],
  termene: ["Termene", "Declarații, autorizații și asigurări care expiră"],
  bani: ["Bani", "Ce ai de plătit și de încasat luna viitoare"],
  clienti: ["Clienți", "Oferte, discuții și contracte semnate"]
};

export const ANSWERS = new Set(
  Object.entries({ rol: ROLES, facturi: INVOICES, firme: FIRMS_COUNT, problema: PAINS, modul: MODULES, plan: { firma: 1, contabil: 1, cabinet: 1, control: 1 } })
    .flatMap(([group, options]) => Object.keys(options).map((id) => `${group}:${id}`))
);
