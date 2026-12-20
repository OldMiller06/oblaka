const form = document.querySelector('#note-form');
const list = document.querySelector('#notes');
const status = document.querySelector('#status');
const esc = (value) => { const node = document.createElement('span'); node.textContent = value; return node.innerHTML; };
async function loadNotes() {
  try {
    const response = await fetch('/api/notes');
    if (!response.ok) throw new Error('Не удалось загрузить заметки');
    const data = await response.json();
    document.querySelector('#instance').textContent = `Backend · ${data.instance}`;
    list.innerHTML = data.notes.length ? data.notes.map((note) => `<li>${esc(note.content)}<time>${new Date(note.created_at).toLocaleString('ru-RU')}</time></li>`).join('') : '<li>Пока нет заметок. Добавьте первую выше.</li>';
  } catch (error) { list.innerHTML = `<li>${esc(error.message)}</li>`; }
}
form.addEventListener('submit', async (event) => {
  event.preventDefault(); status.textContent = 'Сохраняю…';
  try {
    const response = await fetch('/api/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: document.querySelector('#content').value }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Не удалось сохранить');
    form.reset(); status.textContent = `Сохранено · ${data.instance}`; await loadNotes();
  } catch (error) { status.textContent = error.message; }
});
document.querySelector('#refresh').addEventListener('click', loadNotes);
loadNotes();
