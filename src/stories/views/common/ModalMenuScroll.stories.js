import { Box, Card, createTheme, ThemeProvider } from '@mui/material'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import SelectAccordionList from '../../../ui/compound/SelectAccordionList'
import BaseModal from '../../../ui/views/common/BaseModal'

const mobileTheme = createTheme({
  components: {
    MuiUseMediaQuery: {
      defaultProps: {
        matchMedia: (query) =>
          window.matchMedia(
            query === '(max-width: 768px)' ? '(min-width: 0px)' : query
          ),
      },
    },
  },
})

const products = Array.from(
  { length: 30 },
  (_, index) => `Product ${index + 1}`
)
const itemGroups = {
  Products: products.map((product, index) => ({
    id: `product-${index + 1}`,
    layoutDirection: 'vertical',
    subItems: [product],
  })),
}
const groupingValues = Array.from({ length: 8 }, () => [
  'product-1',
  products[0],
])

const MobileChartToolsModal = () => {
  const [open, setOpen] = useState(true)

  return (
    <ThemeProvider theme={mobileTheme}>
      <BaseModal
        open={open}
        label="Chart Tools"
        slotProps={{}}
        onClose={() => setOpen(false)}
      >
        <Card sx={{ height: '100%', overflow: 'hidden' }}>
          <Box
            sx={{
              minHeight: 0,
              height: '100%',
              overflow: 'auto',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Box sx={{ flexGrow: 1 }} />
            <SelectAccordionList
              values={groupingValues}
              label="Group By"
              maxGrouping={8}
              itemGroups={itemGroups}
              getLabel={(value) => value.replace('product-', 'Product ')}
              getSubLabel={(_, value) => value}
              onAddGroup={() => {}}
              onChangeGroupIndex={() => {}}
              onDeleteGroup={() => {}}
              onSelectGroup={() => () => {}}
            />
          </Box>
        </Card>
      </BaseModal>
    </ThemeProvider>
  )
}

const modalMenuScrollStories = {
  title: 'Views/Common/ModalMenuScroll',
  parameters: {
    layout: 'fullscreen',
    layoutWidth: '390px',
    layoutHeight: '500px',
  },
}

export default modalMenuScrollStories

export const GroupByMenuScrollsOnMobile = {
  render: () => <MobileChartToolsModal />,
  play: async ({ canvasElement }) => {
    const bodyElement = canvasElement.ownerDocument.body
    const body = within(bodyElement)
    await userEvent.click(body.getByRole('combobox'))

    await waitFor(() =>
      expect(
        bodyElement.querySelector('.MuiAutocomplete-popper')
      ).not.toBeNull()
    )
    const groupByPopper = bodyElement.querySelector('.MuiAutocomplete-popper')
    const card = bodyElement.querySelector('.MuiCard-root')
    await expect(card.contains(groupByPopper)).toBe(true)

    const groupByList = bodyElement.querySelector('.MuiAutocomplete-listbox')
    await waitFor(() =>
      expect(groupByList.scrollHeight).toBeGreaterThan(groupByList.clientHeight)
    )
    groupByList.scrollTop = groupByList.scrollHeight
    const groupSelect = within(groupByList).getAllByRole('combobox').at(-1)
    const groupSelectAnchor = groupSelect.parentElement
    const availableSpaceBelow =
      groupSelect.ownerDocument.defaultView.innerHeight -
      groupSelectAnchor.getBoundingClientRect().bottom -
      16
    await expect(availableSpaceBelow).toBeLessThan(80)
    await userEvent.click(groupSelect)

    await waitFor(() =>
      expect(bodyElement.querySelector('.MuiMenu-paper')).not.toBeNull()
    )
    const menuPaper = bodyElement.querySelector('.MuiMenu-paper')
    await userEvent.click(
      body.getByRole('button', { name: 'Products (group)' })
    )
    await waitFor(() => expect(body.getByText('Product 30')).toBeVisible())
    await expect(menuPaper.isConnected).toBe(true)
    await expect(
      body.getByRole('button', { name: 'Products (group)' })
    ).toHaveAttribute('aria-expanded', 'true')

    const menuState = () => {
      const { scrollHeight, clientHeight, scrollTop } = menuPaper
      const { bottom } = menuPaper.getBoundingClientRect()
      return {
        scrollHeight,
        clientHeight,
        scrollTop,
        bottom,
        viewportHeight: menuPaper.ownerDocument.defaultView.innerHeight,
      }
    }

    await expect(getComputedStyle(menuPaper).overflowY).toBe('auto')
    await expect(
      Number.parseFloat(getComputedStyle(menuPaper).maxHeight)
    ).toBeLessThanOrEqual(availableSpaceBelow)
    await waitFor(() =>
      expect(menuState().scrollHeight).toBeGreaterThan(menuState().clientHeight)
    )
    await expect(menuState().bottom).toBeLessThanOrEqual(
      menuState().viewportHeight
    )

    menuPaper.scrollTop = menuPaper.scrollHeight
    await expect(menuState().scrollTop).toBeGreaterThan(0)
    await userEvent.click(body.getByText('Product 30'))
    await expect(body.getByText('Chart Tools')).toBeVisible()
  },
}
