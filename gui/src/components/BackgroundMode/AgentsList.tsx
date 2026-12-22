// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
interface AgentsListProps {
  isCreatingAgent?: boolean;
}

export function AgentsList({
  isCreatingAgent: _isCreatingAgent = false,
}: AgentsListProps) {
  return (
    <div className="text-description-muted px-2 py-4 text-center">
      バックグラウンドエージェントは利用できません。
    </div>
  );
}
