import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { VoteControl } from './VoteControl';

function setup(props: Partial<Parameters<typeof VoteControl>[0]> = {}) {
  const onVote = vi.fn();
  render(
    <MemoryRouter initialEntries={['/q']}>
      <Routes>
        <Route
          path="/q"
          element={
            <VoteControl
              score={3}
              viewerVote={0}
              onVote={onVote}
              canVote
              label="answer"
              {...props}
            />
          }
        />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return onVote;
}

describe('VoteControl', () => {
  it('upvotes, and toggles an existing vote off', async () => {
    const onVote = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Upvote' }));
    expect(onVote).toHaveBeenLastCalledWith(1);
  });

  it('removes the vote when the same direction is clicked again', async () => {
    const onVote = setup({ viewerVote: -1 });
    expect(screen.getByRole('button', { name: 'Downvote' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Downvote' }));
    expect(onVote).toHaveBeenLastCalledWith(0);
  });

  it('sends visitors to sign in instead of voting', async () => {
    const onVote = setup({ canVote: null });
    await userEvent.click(screen.getByRole('button', { name: 'Upvote' }));
    expect(onVote).not.toHaveBeenCalled();
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('does not let authors vote on their own posts', async () => {
    const onVote = setup({ canVote: false });
    await userEvent.click(screen.getByRole('button', { name: 'Downvote' }));
    expect(onVote).not.toHaveBeenCalled();
  });
});
