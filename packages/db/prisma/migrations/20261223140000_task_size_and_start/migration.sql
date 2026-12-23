-- How much work a task is (1 to 5) and the day it is planned to start. Both are
-- optional. size_reason holds an agent's explanation until someone accepts it.
BEGIN;
ALTER TABLE tasks ADD COLUMN size SMALLINT CHECK (size BETWEEN 1 AND 5),
 ADD COLUMN size_reason TEXT,
 ADD COLUMN start_date TIMESTAMPTZ(3);
CREATE OR REPLACE FUNCTION agent_sync_snapshot(t tasks) RETURNS JSONB LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('id',t.id,'workspace_id',t.team_id,'project_id',t.project_id,'title',t.title,
 'description',t.description,'status',t.status,'priority',t.priority,'size',t.size,'start_date',t.start_date,'due_date',t.due_date,
 'assignee_id',t.assignee_id,'revision',t.agent_revision::text,
 'steps',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'done',s.done,'position',s.position) ORDER BY s.position,s.id) FROM subtask_items s WHERE s.task_id=t.id),'[]'),
 'attachments',coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'filename',a.filename,'size_bytes',a.size_bytes,'content_type',a.content_type,'comment_id',a.comment_id) ORDER BY a.id)
 FROM attachments a WHERE a.task_id=t.id OR a.comment_id IN(SELECT id FROM comments WHERE task_id=t.id)),'[]'))
$$;
COMMIT;
