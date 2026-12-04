import { vi } from 'vitest'

const { boundingClientRect, createSelectorQuery, exec, rect, select } =
  vi.hoisted(() => {
    const rect = {
      dataset: {},
      id: 'external-target',
      top: 10,
      right: 110,
      bottom: 30,
      left: 20,
      width: 90,
      height: 20,
    }
    const query = {
      select: vi.fn(),
      boundingClientRect: vi.fn(),
      exec: vi.fn(),
    }
    query.select.mockReturnValue(query)
    query.boundingClientRect.mockReturnValue(query)
    query.exec.mockImplementation((callback) => callback([rect]))
    return {
      boundingClientRect: query.boundingClientRect,
      createSelectorQuery: vi.fn(() => query),
      exec: query.exec,
      rect,
      select: query.select,
    }
  })

vi.mock('@tarojs/taro', () => ({ createSelectorQuery }))
vi.mock('@/utils/get-rect', () => ({
  getRect: vi.fn(),
  inBrowser: false,
}))

// eslint-disable-next-line import/first
import { getRectInMultiPlatform } from '../get-rect'

beforeEach(() => {
  createSelectorQuery.mockClear()
  select.mockClear()
  boundingClientRect.mockClear()
  exec.mockClear()
})

test('queries a target by id when no element is available outside the DOM', async () => {
  await expect(
    getRectInMultiPlatform(null, 'external-target')
  ).resolves.toEqual(rect)

  expect(createSelectorQuery).toHaveBeenCalledOnce()
  expect(select).toHaveBeenCalledWith('#external-target')
  expect(boundingClientRect).toHaveBeenCalledOnce()
  expect(exec).toHaveBeenCalledOnce()
})
