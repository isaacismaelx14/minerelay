import clsx from "clsx";
import {
  wizardStepActiveClassName,
  wizardStepClassName,
  wizardStepCompleteClassName,
  wizardSteps,
  wizardStepsClassName,
  type SetupWizardCore,
} from "./shared";

type SetupStepProgressProps = {
  step: SetupWizardCore["wizardStep"];
};

export function SetupStepProgress({ step }: SetupStepProgressProps) {
  const activeWizardStepIndex = wizardSteps.indexOf(step);

  return (
    <ol
      className={clsx(wizardStepsClassName, "m-0 list-none p-0")}
      aria-label="Onboarding steps"
    >
      {wizardSteps.map((wizardStep, index) => (
        <li
          key={wizardStep}
          aria-current={index === activeWizardStepIndex ? "step" : undefined}
          className={clsx(
            wizardStepClassName,
            index < activeWizardStepIndex && wizardStepCompleteClassName,
            index === activeWizardStepIndex && wizardStepActiveClassName,
          )}
        >
          <span className="sr-only">{`Step ${index + 1}: ${wizardStep}`}</span>
        </li>
      ))}
    </ol>
  );
}
