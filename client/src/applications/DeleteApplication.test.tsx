import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  answer,
  button,
  DELETE,
  DETAILS_PATH,
  expired,
  FAILED,
  findHeading,
  GET_APPLICATION,
  GET_TRACKER,
  lateAnswer,
  noConnection,
  noPermission,
  NOT_FOUND,
  notFound,
  ONLY_LOOK,
  openApp,
  stubServer,
  TIMED_OUT,
  TRACKER,
} from './testServer.tsx'

const QUESTION = 'Delete this application for good? You cannot bring it back.'

async function openDetails(...before: string[]) {
  const browser = openApp(...before, DETAILS_PATH)
  await findHeading('Bluepeak')
  return browser
}

async function openQuestion(...before: string[]) {
  const browser = await openDetails(...before)
  await userEvent.click(button('Delete application'))
  return browser
}

describe('the question', () => {
  it('gets the focus, and nothing is sent yet', async () => {
    const { sent } = stubServer()
    await openDetails()
    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument()

    await userEvent.click(button('Delete application'))

    expect(screen.getByRole('group', { name: QUESTION })).toHaveFocus()
    expect(button('Delete')).toBeInTheDocument()
    expect(button('Cancel')).toBeInTheDocument()
    expect(sent()).toEqual([])
  })

  it('"Cancel" closes it and deletes nothing', async () => {
    const { sent } = stubServer()
    await openQuestion()

    await userEvent.click(button('Cancel'))

    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument()
    expect(button('Delete application')).toHaveFocus()
    expect(screen.getByText('Bluepeak')).toBeInTheDocument()
    expect(sent()).toEqual([])
  })

  it.each(['OWNER', 'EDITOR'])('can be opened by the role %s', async (role) => {
    stubServer({ [GET_TRACKER]: answer(200, { ...TRACKER, role }) })
    await openDetails()

    expect(button('Delete application')).toBeInTheDocument()
  })

  it('cannot be opened by a Viewer', async () => {
    stubServer({ [GET_TRACKER]: answer(200, { ...TRACKER, role: 'VIEWER' }) })
    await openDetails()

    expect(screen.queryByText('Delete application')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('"Delete"', () => {
  /** After a successful `DELETE` the application is gone. */
  function stubDeletingServer() {
    const server = stubServer({
      [DELETE]: async () => {
        server.change(GET_APPLICATION, notFound)
        return answer(200, {})()
      },
    })
    return server
  }

  it('opens the list, and the back button does not return', async () => {
    const { sent } = stubDeletingServer()
    const { goBack } = await openQuestion('/home', '/trackers/7')

    await userEvent.click(button('Delete'))

    expect(await findHeading('Job hunt')).toBeInTheDocument()
    expect(screen.getByText('No applications yet.')).toBeInTheDocument()
    expect(sent()).toEqual([{ request: DELETE, body: undefined }])

    await goBack()
    expect(await findHeading('Job hunt')).toBeInTheDocument()
    expect(screen.queryByText(NOT_FOUND)).not.toBeInTheDocument()
  })

  it('does not return either after the application was edited', async () => {
    stubDeletingServer()
    const { goBack } = await openDetails('/trackers/7')
    await userEvent.click(screen.getByRole('link', { name: 'Edit' }))
    await findHeading('Edit application')
    await userEvent.click(button('Cancel'))
    await findHeading('Bluepeak')
    await userEvent.click(button('Delete application'))
    await userEvent.click(button('Delete'))
    await findHeading('Job hunt')

    await goBack()

    expect(await findHeading('Job hunt')).toBeInTheDocument()
    expect(screen.queryByText(NOT_FOUND)).not.toBeInTheDocument()
  })

  it('disables the buttons while the request runs', async () => {
    const late = lateAnswer()
    const { sent } = stubServer({ [DELETE]: late.answer })
    await openQuestion()

    await userEvent.click(button('Delete'))

    expect(button('Delete')).toBeDisabled()
    expect(button('Cancel')).toBeDisabled()
    expect(sent()).toHaveLength(1)
    late.send(200, {})
    expect(await findHeading('Job hunt')).toBeInTheDocument()
  })

  it.each([
    ['a network error', noConnection, FAILED],
    ['"no_permission"', noPermission, ONLY_LOOK],
  ])('shows a text and can be tried again after %s', async (_name, refusal, text) => {
    stubServer({ [DELETE]: refusal })
    await openQuestion()

    await userEvent.click(button('Delete'))

    const message = await screen.findByText(text)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(screen.getByText('Bluepeak')).toBeInTheDocument()
    expect(button('Delete')).toBeEnabled()
  })

  it('shows "not_found" if somebody else was faster', async () => {
    stubServer({ [DELETE]: notFound })
    await openQuestion()

    await userEvent.click(button('Delete'))

    expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument()
    expect(screen.queryByText('Bluepeak')).not.toBeInTheDocument()
  })

  it('opens the login page after a time-out', async () => {
    stubServer({ [DELETE]: expired })
    await openQuestion()

    await userEvent.click(button('Delete'))

    expect(await findHeading('Log in')).toBeInTheDocument()
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })
})
