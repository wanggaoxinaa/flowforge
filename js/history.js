/* 基于快照的撤销 / 重做栈 */

export class History {
  constructor(limit = 120) {
    this.limit = limit;
    this.entries = [];
    this.index = -1;
    this.onChange = null;
  }

  init(snapshot) {
    this.entries = [{ snapshot, label: '打开文档', time: Date.now() }];
    this.index = 0;
    this.onChange?.();
  }

  reset(snapshot, label = '新建文档') {
    this.init(snapshot);
    this.entries[0].label = label;
  }

  commit(snapshot, label = '编辑') {
    if (!snapshot) return false;
    const current = this.entries[this.index];
    if (current && current.snapshot === snapshot) return false;

    this.entries = this.entries.slice(0, this.index + 1);
    this.entries.push({ snapshot, label, time: Date.now() });
    if (this.entries.length > this.limit) {
      this.entries.shift();
    }
    this.index = this.entries.length - 1;
    this.onChange?.();
    return true;
  }

  undo() {
    if (!this.canUndo) return null;
    this.index -= 1;
    this.onChange?.();
    return this.entries[this.index];
  }

  redo() {
    if (!this.canRedo) return null;
    this.index += 1;
    this.onChange?.();
    return this.entries[this.index];
  }

  get canUndo() {
    return this.index > 0;
  }

  get canRedo() {
    return this.index >= 0 && this.index < this.entries.length - 1;
  }

  get undoLabel() {
    return this.canUndo ? this.entries[this.index - 1]?.label : '';
  }

  get redoLabel() {
    return this.canRedo ? this.entries[this.index + 1]?.label : '';
  }
}
