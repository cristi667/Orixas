/* Cerere POST către backend. Întoarce mereu { ok, ...corp }, inclusiv fără conexiune. */
export async function post(path, body) {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
    return { ...(await response.json()), ok: response.ok };
  } catch {
    return { ok: false, message: "Nu ne putem conecta la server. Verifică internetul și încearcă din nou." };
  }
}
