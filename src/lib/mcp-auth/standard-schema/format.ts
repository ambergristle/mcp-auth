import { StandardSchemaV1 } from '.';


const format = (issues: StandardSchemaV1.Issue[]) => {
  return issues.map((issue) => issue.message).join(', ')
}