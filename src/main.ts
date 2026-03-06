import "./style.css";

const app = document.querySelector<HTMLDivElement>("#app")!;
const API = "http://localhost:3000";

type TaskStatus = "new" | "doing" | "done";

type Member = {
  id: string;
  name: string;
  category: "ux" | "dev frontend" | "dev backend" | string;
};

type Task = {
  id: string;
  title: string;
  description: string;
  category: "ux" | "dev frontend" | "dev backend" | string;
  status: TaskStatus;
  assignedTo: string | null;
  timestamp: string;
  startedAt?: string | null;
  completedAt?: string | null;
};

let toastTimeout: number | undefined;

function escapeHtml(str: string) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function fmt(iso?: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString();
}

function toast(type: "info" | "success" | "error", message: string) {
  const box = document.querySelector<HTMLDivElement>("#toast");
  if (!box) return;

  box.className = `toast ${type}`;
  box.textContent = message;
  box.style.opacity = "1";

  if (toastTimeout) {
    window.clearTimeout(toastTimeout);
  }

  toastTimeout = window.setTimeout(() => {
    box.style.opacity = "0";
  }, 2500);
}

async function fetchJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Request failed: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

async function load() {
  try {
    const [tasks, members] = await Promise.all([
      fetchJSON<Task[]>(`${API}/assignments`),
      fetchJSON<Member[]>(`${API}/members`)
    ]);

    const newTasks = tasks.filter((t) => t.status === "new");
    const doingTasks = tasks.filter((t) => t.status === "doing");
    const doneTasks = tasks.filter((t) => t.status === "done");

    app.innerHTML = `
      <div class="container">
        <div id="toast" class="toast" style="opacity:0"></div>

        <h1>Scrum Board</h1>

        <form id="memberForm" class="form">
          <input id="memberName" placeholder="Member name" required />

          <div class="select-wrap">
            <select id="memberCategory" required>
              <option value="">Select category</option>
              <option value="ux">ux</option>
              <option value="dev frontend">dev frontend</option>
              <option value="dev backend">dev backend</option>
            </select>
            <span class="select-arrow">⌄</span>
          </div>

          <button type="submit" class="btn-primary">Add member</button>
        </form>

        <form id="taskForm" class="form">
          <input id="title" placeholder="Task title" required />
          <input id="description" placeholder="Task description" required />

          <div class="select-wrap">
            <select id="category" required>
              <option value="">Select category</option>
              <option value="ux">ux</option>
              <option value="dev frontend">dev frontend</option>
              <option value="dev backend">dev backend</option>
            </select>
            <span class="select-arrow">⌄</span>
          </div>

          <button type="submit" class="btn-primary">Add task</button>
        </form>

        <div class="board">
          ${column("New", newTasks, members)}
          ${column("Doing", doingTasks, members)}
          ${column("Done", doneTasks, members)}
        </div>
      </div>
    `;
  } catch (err) {
    console.error(err);
    app.innerHTML = `
      <div class="container">
        <h1>Scrum Board</h1>
        <p style="color:#b00020;">Failed to load data. Is the backend running on ${API}?</p>
      </div>
    `;
  }
}

function column(title: "New" | "Doing" | "Done", tasks: Task[], members: Member[]) {
  const cls = title.toLowerCase();

  return `
    <div class="column ${cls}">
      <div class="col-head">${title}</div>
      <div class="col-body">
        ${
          tasks.length === 0
            ? `<div class="empty">No tasks here</div>`
            : tasks.map((t) => card(t, members)).join("")
        }
      </div>
    </div>
  `;
}

function membersForCategory(category: string, members: Member[]) {
  return members.filter((m) => m.category === category);
}

function card(t: Task, members: Member[]) {
  const assignedName =
    t.assignedTo
      ? members.find((m) => m.id === t.assignedTo)?.name || t.assignedTo
      : null;

  const eligibleMembers = membersForCategory(t.category, members);

  const newActions =
    t.status === "new"
      ? eligibleMembers.length === 0
        ? `<div class="hint warn">No members available for <b>${escapeHtml(t.category)}</b></div>`
        : `
          <div class="card-actions">
            <div class="select-wrap small">
              <select class="memberSelect" data-task="${t.id}">
                <option value="">Assign member</option>
                ${eligibleMembers
                  .map((m) => `<option value="${m.id}">${escapeHtml(m.name)}</option>`)
                  .join("")}
              </select>
              <span class="select-arrow">⌄</span>
            </div>

            <button class="btn-assign" data-task="${t.id}">Assign</button>
          </div>
        `
      : "";

  const doingActions =
    t.status === "doing"
      ? `
        <div class="card-actions">
          <button class="btn-done" data-task="${t.id}">Done</button>
        </div>
      `
      : "";

  const doneActions =
    t.status === "done"
      ? `
        <div class="card-actions">
          <button class="btn-delete" data-task="${t.id}">Delete</button>
        </div>
      `
      : "";

  const created = fmt(t.timestamp);
  const started = fmt(t.startedAt ?? null);
  const completed = fmt(t.completedAt ?? null);

  let timeLine = `Created: ${created}`;
  if (t.status === "doing") timeLine = `Started: ${started || created}`;
  if (t.status === "done") timeLine = `Completed: ${completed || created}`;

  return `
    <div class="card" data-task="${t.id}">
      <div class="card-top">
        <strong>${escapeHtml(t.title)}</strong>
      </div>

      <p>${escapeHtml(t.description)}</p>

      <div class="meta">
        ${escapeHtml(t.category)}
        ${assignedName ? ` • assigned: ${escapeHtml(assignedName)}` : ""}
        • ${t.status}
      </div>

      <div class="timestamp">${timeLine}</div>

      ${newActions}
      ${doingActions}
      ${doneActions}
    </div>
  `;
}

function setupListenersOnce() {
  document.addEventListener("submit", async (e) => {
    const memberForm = (e.target as HTMLElement).closest<HTMLFormElement>("#memberForm");
    if (memberForm) {
      e.preventDefault();

      if (!memberForm.checkValidity()) {
        memberForm.reportValidity();
        return;
      }

      const nameEl = document.querySelector<HTMLInputElement>("#memberName")!;
      const catEl = document.querySelector<HTMLSelectElement>("#memberCategory")!;

      try {
        await fetchJSON(`${API}/members`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: nameEl.value.trim(),
            category: catEl.value
          })
        });

        memberForm.reset();
        toast("success", "Member added.");
        load();
      } catch (err) {
        console.error(err);
        toast("error", "Failed to add member.");
      }

      return;
    }

    const taskForm = (e.target as HTMLElement).closest<HTMLFormElement>("#taskForm");
    if (taskForm) {
      e.preventDefault();

      if (!taskForm.checkValidity()) {
        taskForm.reportValidity();
        return;
      }

      const titleEl = document.querySelector<HTMLInputElement>("#title")!;
      const descEl = document.querySelector<HTMLInputElement>("#description")!;
      const catEl = document.querySelector<HTMLSelectElement>("#category")!;

      try {
        await fetchJSON<Task>(`${API}/assignments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: titleEl.value.trim(),
            description: descEl.value.trim(),
            category: catEl.value
          })
        });

        taskForm.reset();
        toast("success", "Task added.");
        load();
      } catch (err) {
        console.error(err);
        toast("error", "Failed to add task.");
      }
    }
  });

  document.addEventListener("click", async (e) => {
    const assignBtn = (e.target as HTMLElement).closest<HTMLButtonElement>(".btn-assign");
    const doneBtn = (e.target as HTMLElement).closest<HTMLButtonElement>(".btn-done");
    const deleteBtn = (e.target as HTMLElement).closest<HTMLButtonElement>(".btn-delete");

    if (assignBtn) {
      const taskId = assignBtn.dataset.task!;
      const select = document.querySelector<HTMLSelectElement>(
        `.memberSelect[data-task="${taskId}"]`
      );

      const memberId = select?.value;

      if (!memberId) {
        select?.setCustomValidity("Please choose a member.");
        select?.reportValidity();
        select?.addEventListener("change", () => select.setCustomValidity(""), { once: true });
        return;
      }

      try {
        await fetchJSON<Task>(`${API}/assign/${taskId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ memberId })
        });

        toast("success", "Assigned → moved to Doing.");
        load();
      } catch (err) {
        console.error(err);
        toast("error", "Could not assign. Category might not match.");
      }

      return;
    }

    if (doneBtn) {
      const taskId = doneBtn.dataset.task!;

      try {
        await fetchJSON<Task>(`${API}/done/${taskId}`, { method: "PATCH" });
        toast("success", "Marked as Done.");
        load();
      } catch (err) {
        console.error(err);
        toast("error", "Failed to mark done.");
      }

      return;
    }

    if (deleteBtn) {
      const taskId = deleteBtn.dataset.task!;

      try {
        await fetchJSON<Task>(`${API}/assignments/${taskId}`, { method: "DELETE" });
        toast("success", "Deleted.");
        load();
      } catch (err) {
        console.error(err);
        toast("error", "Delete failed.");
      }
    }
  });
}

setupListenersOnce();
load();