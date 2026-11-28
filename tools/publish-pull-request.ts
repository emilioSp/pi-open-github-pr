/**
 * Objective: Expose the pull request publishing service as a Pi tool.
 * Used: By the open-github-pr command after repository inspection.
 */

import { Type } from '@earendil-works/pi-ai';
import { defineTool } from '@earendil-works/pi-coding-agent';

import {
  PUBLISH_PULL_REQUEST_STATUS,
  type PublishPullRequestResult,
  publishPullRequest,
} from '#services/publish-pull-request.ts';
import { openGithubPrWorkflow } from '#workflow/open-github-pr-workflow.ts';

const formatPublishResult = (result: PublishPullRequestResult): string => {
  const lines = [
    `Status: ${result.status}`,
    `Message: ${result.message}`,
    `Git push executed: ${result.gitPushExecuted ? 'yes' : 'no'}`,
    result.number ? `Pull request: #${result.number}` : undefined,
    result.url ? `URL: ${result.url}` : undefined,
  ];

  return lines.filter((line): line is string => Boolean(line)).join('\n');
};

export const definePublishPullRequestTool = () =>
  defineTool({
    name: 'publish_pull_request',
    label: 'Publish pull request',
    description:
      'Push existing commits when necessary, then create or update the open pull request. Use only after inspect-repository-before-pr. This tool never creates commits or changes repository files.',
    promptSnippet: 'Create or update the current branch pull request',
    promptGuidelines: [
      'Use concise English text by default.',
      'The title must start with feat:, fix:, or chore:.',
      'Fill all fields in the pull request description template.',
    ],
    parameters: Type.Object({
      title: Type.String({
        description: 'A concise PR title with feat:, fix:, or chore:.',
      }),
      description: Type.Object({
        problem: Type.Array(Type.String(), {
          description: 'Problem section bullet text.',
          minItems: 1,
        }),
        solution: Type.Array(Type.String(), {
          description:
            'Describe the change and any important compatibility or operational effects.',
          minItems: 1,
        }),
        verification: Type.Array(Type.String(), {
          description: 'Concrete behavior the reviewer should verify.',
          minItems: 1,
        }),
      }),
    }),
    executionMode: 'sequential',
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      if (!openGithubPrWorkflow.isWorkflowActive()) {
        const result: PublishPullRequestResult = {
          status: PUBLISH_PULL_REQUEST_STATUS.BLOCKED,
          message: 'The /open-github-pr workflow is not active.',
          gitPushExecuted: false,
        };

        return {
          content: [{ type: 'text', text: formatPublishResult(result) }],
          details: result,
        };
      }

      const result = await publishPullRequest({
        cwd: ctx.cwd,
        title: params.title,
        description: params.description,
      });

      return {
        content: [{ type: 'text', text: formatPublishResult(result) }],
        details: result,
      };
    },
  });
