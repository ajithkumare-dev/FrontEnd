import React, { useState } from "react";
import { toast } from "react-toastify";
import {
  getTaskList,
  insertTask,
  type TaskPriority,
  type TaskResponse,
} from "../../api/TaskApiServices";
import { Modal, cls } from "./taskUi";

interface Props {
  instId: number;
  divId: number;
  projectId: number;
  moduleId: number;
  projectName: string;
  moduleName: string;
  existingTasks: TaskResponse[];
  onClose: () => void;
  onAdded: (tasks: TaskResponse[], added?: TaskResponse) => void;
}

const TaskModal: React.FC<Props> = ({
  instId,
  divId,
  projectId,
  moduleId,
  projectName,
  moduleName,
  existingTasks,
  onClose,
  onAdded,
}) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [deadline, setDeadline] = useState("");
  const [approver, setApprover] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) return toast.error("Task title is required");
    if (!approver.trim()) return toast.error("Approver is required");
    if (!deadline) return toast.error("Deadline is required");

    const oldIds = new Set(existingTasks.map((t) => t.TASK_ID));

    setSaving(true);
    try {
      await insertTask({
        INST_ID: instId,
        DIV_ID: divId,
        PROJECT_ID: projectId,
        MODULE_ID: moduleId,
        // The API needs a value above 0; ActpriTask generates the real id.
        TASK_ID: Math.max(0, ...oldIds) + 1,
        TASK_TITLE: title.trim(),
        TASK_DESCRIPTION: description.trim() || undefined,
        PRIORITY: priority,
        APPROVER_BY: approver.trim(),
        DEADLINE_DATE: deadline,
        USER_ID: sessionStorage.getItem("StaffId") ?? "",
      });
      toast.success("Task added successfully.");

      // Reload and pick the row that was not there before.
      const tasks = await getTaskList({
        INST_ID: instId,
        DIV_ID: divId,
        PROJECT_ID: projectId,
        MODULE_ID: moduleId,
      });
      const added = tasks
        .filter((t) => !oldIds.has(t.TASK_ID) && t.TASK_TITLE === title.trim())
        .sort((a, b) => b.TASK_ID - a.TASK_ID)[0];

      onAdded(tasks, added);
    } catch (error: any) {
      toast.error(error.message || "Failed to add task.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal elevated dismissOnBackdrop={false} title="Add New Task" onClose={() => !saving && onClose()}>
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="text-sm text-gray-600">
          <b>{projectName}</b> / <b>{moduleName}</b>
        </div>

        <label className={cls.field}>
          <span className={cls.label}>Task Title *</span>
          <input type="text" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={cls.input} />
        </label>

        <label className={cls.field}>
          <span className={cls.label}>Description</span>
          <textarea maxLength={1000} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={cls.textarea} />
        </label>

        <div className={cls.grid2}>
          <label className={cls.field}>
            <span className={cls.label}>Priority</span>
            <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className={cls.input}>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>
          </label>
          <label className={cls.field}>
            <span className={cls.label}>Deadline *</span>
            <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={cls.input} />
          </label>
        </div>

        <label className={cls.field}>
          <span className={cls.label}>Approver (PM / Team Leader) *</span>
          <input type="text" maxLength={20} value={approver} onChange={(e) => setApprover(e.target.value)} className={cls.input} />
        </label>

        <div className={`${cls.modalActions} border-t border-[#e3e6ea] pt-3`}>
          <button type="button" onClick={onClose} disabled={saving} className={cls.btnCancel}>Cancel</button>
          <button type="submit" disabled={saving} className={cls.btnPrimary}>
            {saving ? "Saving..." : "Save Task"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default TaskModal;