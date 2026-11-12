import {
  SetupWizardDoneStep,
  SetupWizardLandStep,
  SetupWizardLookAdvanced,
  SetupWizardLookThemes,
  SetupWizardMakeStep,
  SetupWizardProfileMain,
  SetupWizardProfileProtection,
  SetupWizardQuickFolders,
  SetupWizardQuickOutputs,
  SetupWizardQuickPerformance,
  SetupWizardQuickStartMode,
  SetupWizardQuickSummary
} from './SetupWizardSteps'
import type { SetupWizardStepContentProps } from './SetupWizardHelpers'

export type { SetupWizardStepContentProps } from './SetupWizardHelpers'

export function SetupWizardStepContent(p: SetupWizardStepContentProps): React.JSX.Element {
  if (p.phase === 'done') return <SetupWizardDoneStep results={p.results} />
  switch (p.id) {
    case 'make':
      return <SetupWizardMakeStep makes={p.makes} setMakes={p.setMakes} makeChoices={p.makeChoices} />
    case 'quick':
      return (
        <>
          <p className="onb-step-title">Quick setup</p>
          <SetupWizardQuickStartMode draft={p.draft} set={p.set} />
          <SetupWizardQuickSummary makes={p.makes} draft={p.draft} go={p.go} />
          <SetupWizardQuickFolders draft={p.draft} before={p.before} set={p.set} block={p.block} pick={p.pick} lib={p.lib} info={p.info} refreshLibrary={p.refreshLibrary} />
          <SetupWizardQuickPerformance draft={p.draft} before={p.before} set={p.set} />
          <SetupWizardQuickOutputs draft={p.draft} set={p.set} />
        </>
      )
    case 'look':
      return (
        <>
          <p className="onb-step-title">Pick your look</p>
          <SetupWizardLookThemes settings={p.settings} onPatch={p.onPatch} />
          <SetupWizardLookAdvanced draft={p.draft} set={p.set} />
        </>
      )
    case 'profile':
      return (
        <>
          <p className="onb-step-title">Create your profile</p>
          <SetupWizardProfileMain
            draft={p.draft}
            set={p.set}
            name={p.name}
            setName={p.setName}
            nameTried={p.nameTried}
            security={p.security}
            setSecurity2={p.setSecurity2}
          />
          <SetupWizardProfileProtection
            draft={p.draft}
            set={p.set}
            security={p.security}
            setSecurity2={p.setSecurity2}
            libState={p.libState}
            plan={p.plan}
            protects={p.protects}
          />
        </>
      )
    case 'land':
      return (
        <SetupWizardLandStep
          name={p.name}
          profileName={p.profileName}
          makes={p.makes}
          changes={p.changes}
          draft={p.draft}
          plan={p.plan}
          lib={p.lib}
          info={p.info}
        />
      )
    default:
      return <></>
  }
}
