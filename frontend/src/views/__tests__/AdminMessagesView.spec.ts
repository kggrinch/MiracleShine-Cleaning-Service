import { flushPromises, mount } from '@vue/test-utils'
import type { AxiosResponse } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '@/services/api'
import AdminMessagesView from '../AdminMessagesView.vue'

vi.mock('@/services/api', () => ({
  default: { get: vi.fn(), patch: vi.fn(), post: vi.fn() },
}))

describe('AdminMessagesView contact workflow', () => {
  const message = {
    id: 'message-1',
    customerName: 'Ava Smith',
    email: 'ava@example.com',
    phone: '425-555-0101',
    subject: 'Cleaning estimate',
    message: 'Please contact me about an estimate.',
    status: 'NEW' as const,
    createdAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
  }

  beforeEach(() => {
    vi.mocked(api.get).mockReset()
    vi.mocked(api.get).mockResolvedValueOnce({
      data: [{ ...message }],
    } as AxiosResponse)
    vi.mocked(api.get).mockResolvedValue({ data: [] } as AxiosResponse)
    vi.mocked(api.patch).mockReset()
    vi.mocked(api.patch).mockResolvedValue({
      data: { ...message, status: 'READ' },
    } as AxiosResponse)
    vi.mocked(api.post).mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('marks a new message read when its email link is clicked', async () => {
    const wrapper = mount(AdminMessagesView)
    await flushPromises()
    expect(wrapper.find('select').exists()).toBe(false)

    await wrapper.get('a[href^="mailto:"]').trigger('click')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/admin/contact-messages/message-1/status', {
      status: 'READ',
    })
    expect(wrapper.text()).toContain('READ')
    expect(wrapper.text()).toContain('Close message')
  })

  it('marks a new message read when its phone link is clicked', async () => {
    const wrapper = mount(AdminMessagesView)
    await flushPromises()

    await wrapper.get('a[href^="tel:"]').trigger('click')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/admin/contact-messages/message-1/status', {
      status: 'READ',
    })
  })

  it('confirms closing and removes a closed message from the active inbox', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(api.patch).mockResolvedValue({
      data: { ...message, status: 'CLOSED' },
    } as AxiosResponse)
    const wrapper = mount(AdminMessagesView)
    await flushPromises()

    await wrapper.get('article button').trigger('click')
    await flushPromises()

    expect(window.confirm).toHaveBeenCalled()
    expect(api.patch).toHaveBeenCalledWith('/admin/contact-messages/message-1/status', {
      status: 'CLOSED',
    })
    expect(api.get).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('No contact messages have been received.')
  })

  it('shows closed history and allows archiving a closed message', async () => {
    const closedMessage = { ...message, status: 'CLOSED' as const }
    const archivedMessage = {
      ...closedMessage,
      archivedAt: '2026-02-01T00:00:00.000Z',
    }
    vi.mocked(api.get).mockReset()
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: [{ ...message }] } as AxiosResponse)
      .mockResolvedValueOnce({ data: [closedMessage] } as AxiosResponse)
      .mockResolvedValueOnce({ data: [archivedMessage] } as AxiosResponse)
    vi.mocked(api.post).mockResolvedValue({ data: archivedMessage } as AxiosResponse)
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    const wrapper = mount(AdminMessagesView)
    await flushPromises()
    await wrapper.get('[aria-label="Contact message view"] button:last-child').trigger('click')
    await flushPromises()

    expect(api.get).toHaveBeenLastCalledWith('/admin/contact-messages', {
      params: { status: 'CLOSED' },
    })
    expect(wrapper.text()).toContain('CLOSED')
    expect(wrapper.text()).toContain('Archive now')

    await wrapper.get('article button').trigger('click')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/admin/contact-messages/message-1/archive')
    expect(wrapper.text()).toContain('ARCHIVED')
    expect(wrapper.text()).not.toContain('Archive now')
  })
})
