// File name: ThinkingSpinner.tsx
// © 2026 Schwarzemona All rights reserved.
import styled, { keyframes } from "styled-components";

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const pulse = keyframes`
  0%, 80%, 100% { opacity: 0.2; transform: scale(0.6); }
  40% { opacity: 1; transform: scale(1); }
`;

const SpinnerWrapper = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1em;
  height: 1em;
  position: relative;
  animation: ${spin} 2s linear infinite;
`;

const Dot = styled.span<{ delay: number }>`
  position: absolute;
  width: 0.25em;
  height: 0.25em;
  border-radius: 50%;
  background-color: currentColor;
  animation: ${pulse} 1.4s ease-in-out infinite;
  animation-delay: ${(props) => props.delay}s;

  &:nth-child(1) {
    top: 0;
    left: 50%;
    transform: translateX(-50%);
  }
  &:nth-child(2) {
    bottom: 0.1em;
    left: 0.1em;
  }
  &:nth-child(3) {
    bottom: 0.1em;
    right: 0.1em;
  }
`;

export function ThinkingSpinner() {
  return (
    <SpinnerWrapper>
      <Dot delay={0} />
      <Dot delay={0.4} />
      <Dot delay={0.8} />
    </SpinnerWrapper>
  );
}

export default ThinkingSpinner;
