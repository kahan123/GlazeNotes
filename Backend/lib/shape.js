/** Database rows → what the app receives. */
exports.note = (n) => n && ({
    _id: n.id, title: n.title, content: n.content, contentPreview: n.preview, tags: n.tags || [], isPinned: n.is_pinned, isPublic: n.is_public,
    folder: n.folder_id, deletedAt: n.deleted_at || undefined, createdAt: n.created_at, updatedAt: n.updated_at, similarityScore: n.score,
});
exports.folder = (f) => ({ _id: f.id, name: f.name, color: f.color, createdAt: f.created_at });
exports.message = (m) => ({ _id: String(m.id), role: m.role, text: m.text, sources: m.sources || [], timestamp: m.created_at });
