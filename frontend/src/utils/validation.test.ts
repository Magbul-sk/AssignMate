import { describe, expect, it } from 'vitest'
import type { AssignmentFormData } from '@/types/assignment'
import {
  addDaysIso,
  firstInvalidStep,
  normalisePhone,
  validateAll,
  validateFile,
  validateFileList,
  validateStep,
} from './validation'

const valid: AssignmentFormData = {
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  countryCode: '+44',
  whatsappNumber: '7700 900123',
  subject: 'Computer Science',
  assignmentTitle: '',
  weightage: '40',
  submissionDate: addDaysIso(7),
  submissionTime: '17:00',
  projectType: 'individual',
  supportTypes: ['proofreading'],
  assignmentDescription: 'Please help me structure my report on engines.',
  additionalNotes: '',
  files: [],
  acceptedTerms: true,
}

const fakeFile = (name: string, size: number, type: string) =>
  ({ name, size, type }) as unknown as File

describe('validation', () => {
  it('accepts a complete, valid form', () => {
    expect(validateAll(valid)).toEqual({})
  })

  it('validates step 1 fields', () => {
    const errors = validateStep(0, { ...valid, fullName: '', email: 'bad', whatsappNumber: '12' })
    expect(Object.keys(errors).sort()).toEqual(['email', 'fullName', 'whatsappNumber'])
  })

  it('validates weightage range and integer', () => {
    for (const w of ['0', '101', '', '4.5']) {
      expect(validateStep(1, { ...valid, weightage: w }).weightage).toBeTruthy()
    }
    expect(validateStep(1, { ...valid, weightage: '100' }).weightage).toBeUndefined()
  })

  it('rejects past submission dates', () => {
    expect(validateStep(1, { ...valid, submissionDate: '2000-01-01' }).submissionDate).toBeTruthy()
  })

  it('requires at least one support type and a description of 20+ chars', () => {
    const errors = validateStep(2, { ...valid, supportTypes: [], assignmentDescription: 'short' })
    expect(errors.supportTypes).toBeTruthy()
    expect(errors.assignmentDescription).toBeTruthy()
  })

  it('requires the declaration on the review step', () => {
    expect(validateStep(4, { ...valid, acceptedTerms: false }).acceptedTerms).toBeTruthy()
  })

  it('finds the first invalid step', () => {
    expect(firstInvalidStep(validateAll({ ...valid, supportTypes: [] }))).toBe(2)
  })

  it('validates files by extension, type and size', () => {
    expect(validateFile(fakeFile('brief.pdf', 1000, 'application/pdf'))).toBeUndefined()
    expect(validateFile(fakeFile('brief.docx', 1000, ''))).toBeUndefined()
    expect(validateFile(fakeFile('virus.exe', 1000, 'application/octet-stream'))).toBeTruthy()
    expect(validateFile(fakeFile('image.pdf', 1000, 'image/png'))).toBeTruthy()
    expect(validateFile(fakeFile('big.pdf', 11 * 1024 * 1024, 'application/pdf'))).toBeTruthy()
    expect(validateFile(fakeFile('empty.pdf', 0, 'application/pdf'))).toBeTruthy()
  })

  it('limits the total size of all files together', () => {
    const MB = 1024 * 1024
    const limits = { maxSizeMb: 10, maxFiles: 5, maxTotalMb: 4 }
    const two = [fakeFile('a.pdf', 2 * MB, 'application/pdf'), fakeFile('b.pdf', 1.5 * MB, 'application/pdf')]
    expect(validateFileList(two, limits)).toBeUndefined()
    const tooMuch = [...two, fakeFile('c.pdf', 1 * MB, 'application/pdf')]
    expect(validateFileList(tooMuch, limits)).toMatch(/add up to more than 4 MB/)
    expect(validateFileList(tooMuch, { maxSizeMb: 10, maxFiles: 5 })).toBeUndefined() // no total limit set
  })

  it('normalises phone numbers', () => {
    expect(normalisePhone('(7700) 900-123')).toBe('7700900123')
  })
})
