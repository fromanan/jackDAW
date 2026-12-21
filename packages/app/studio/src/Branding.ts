export namespace Branding {
    export const ProjectName = "JackDAW"
    export const ProjectTitle = `${ProjectName} Studio`

    export const render = (template: string): string => template
        .replaceAll("{{projectName}}", ProjectName)
        .replaceAll("{{projectTitle}}", ProjectTitle)
}
